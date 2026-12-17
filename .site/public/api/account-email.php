<?php
if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === basename(__FILE__)) { http_response_code(404); exit; }

const ACC_EMAIL_CODE_TTL = 600;

function acc_email_address($value) {
  if (!is_string($value)) return null;
  $value = trim($value);
  if (strlen($value) > 254 || !filter_var($value, FILTER_VALIDATE_EMAIL)) return null;
  $at = strrpos($value, '@');
  $domain = strtolower(substr($value, $at + 1));
  if ($value[0] === '"' || !preg_match('/\A[a-z0-9.-]+\z/', $domain)) return null;
  return substr($value, 0, $at) . '@' . $domain;
}

function acc_email_scope($in) {
  if (($in['link'] ?? false) !== true) {
    if (($in['consent'] ?? false) !== true) out(400, array('error' => 'Подтвердите согласие на обработку персональных данных'));
    return array(null, '');
  }
  $u = need_user();
  return array($u, hash('sha256', $_COOKIE[ACC_COOKIE]));
}

function acc_email_start($db, $cfg, $in) {
  list($u, $scope) = acc_email_scope($in);
  $email = acc_email_address($in['email'] ?? null);
  if ($email === null) out(400, array('error' => 'Введите корректный адрес почты'));
  $sender = acc_email_address($cfg['auth_email_from'] ?? 'noreply@nikalimp.ru');
  if ($sender === null || !function_exists('mail')) out(503, array('error' => 'Отправка писем временно недоступна'));

  $now = time();
  $ip = (string)($_SERVER['REMOTE_ADDR'] ?? '');
  $token = bin2hex(random_bytes(24));
  $key = hash('sha256', $token);
  $code = (string)random_int(100000, 999999);

  $db->exec('BEGIN IMMEDIATE');
  $db->prepare('DELETE FROM email_codes WHERE created_at <= ?')->execute(array($now - 3600));
  if ($u) {
    if (acc_login_email($u['id']) !== null) {
      $db->exec('ROLLBACK');
      out(409, array('error' => 'Почта для входа уже привязана'));
    }
    $st = $db->prepare('SELECT 1 FROM sessions WHERE hash = ? AND expires_at > ?');
    $st->execute(array($scope, $now + ACC_SESSION_DAYS * 86400 - 900));
    if (!$st->fetchColumn()) {
      $db->exec('ROLLBACK');
      out(403, array('error' => 'Выйдите из кабинета и войдите через Telegram снова. Затем подтвердите почту в профиле.'));
    }
  }
  $st = $db->prepare('SELECT COUNT(*) AS total, COUNT(CASE WHEN ip = ? THEN 1 END) AS ip_total,
    COUNT(CASE WHEN email = ? COLLATE NOCASE THEN 1 END) AS email_total,
    MAX(CASE WHEN email = ? COLLATE NOCASE AND code_hash IS NOT NULL THEN created_at END) AS last_code FROM email_codes');
  $st->execute(array($ip, $email, $email));
  $rate = $st->fetch();
  if ($rate['total'] >= 100 || $rate['ip_total'] >= 15 || $rate['email_total'] >= 5 || $now - (int)$rate['last_code'] < 60) {
    $db->exec('ROLLBACK');
    out(429, array('error' => 'Слишком много запросов кода. Попробуйте позже.'));
  }
  $db->prepare('INSERT INTO email_codes (token_hash, code_hash, email, scope, ip, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    ->execute(array($key, hash('sha256', $token . $code), $email, $scope, $ip, $now));
  $db->exec('COMMIT');

  $purpose = $u ? 'привязки почты к кабинету' : 'входа в кабинет';
  $subject = '=?UTF-8?B?' . base64_encode('Код от nikalimp.ru') . '?=';
  $body = "Код для $purpose на nikalimp.ru: $code\r\n\r\nКод действует 10 минут. Никому его не сообщайте. Если вы его не запрашивали, пропустите это письмо.";
  if (!@mail($email, $subject, $body, "From: nikalimp.ru <$sender>\r\nContent-Type: text/plain; charset=UTF-8")) {
    $db->prepare('UPDATE email_codes SET code_hash = NULL WHERE token_hash = ?')->execute(array($key));
    out(503, array('error' => 'Не удалось отправить письмо. Попробуйте позже.'));
  }
  out(200, array('token' => $token));
}

function acc_email_verify($db, $in, $origin) {
  list($u, $scope) = acc_email_scope($in);
  $token = $in['token'] ?? '';
  $code = $in['code'] ?? '';
  if (!is_string($token) || !preg_match('/\A[0-9a-f]{48}\z/', $token) || !is_string($code) || !preg_match('/\A[0-9]{6}\z/', $code)) {
    out(400, array('error' => 'Введите 6 цифр из письма'));
  }
  $db->exec('BEGIN IMMEDIATE');
  $st = $db->prepare('SELECT * FROM email_codes WHERE token_hash = ? AND code_hash IS NOT NULL AND scope = ? AND created_at > ?');
  $st->execute(array(hash('sha256', $token), $scope, time() - ACC_EMAIL_CODE_TTL));
  $row = $st->fetch();
  if (!$row || ($u && !acc_user())) {
    $db->exec('ROLLBACK');
    out(400, array('error' => 'Код устарел. Запросите новый код.'));
  }
  if ($row['attempts'] >= 5) {
    $db->exec('ROLLBACK');
    out(429, array('error' => 'Пять неверных попыток. Запросите новый код.'));
  }
  if (!hash_equals($row['code_hash'], hash('sha256', $token . $code))) {
    $db->prepare('UPDATE email_codes SET attempts = attempts + 1 WHERE token_hash = ?')->execute(array($row['token_hash']));
    $db->exec('COMMIT');
    out(400, array('error' => 'Код не подходит'));
  }
  $db->prepare('UPDATE email_codes SET code_hash = NULL WHERE token_hash = ?')->execute(array($row['token_hash']));
  $email = $row['email'];
  $st = $db->prepare('SELECT u.* FROM email_identities e JOIN users u ON u.id = e.user_id WHERE e.email = ?');
  $st->execute(array($email));
  $owner = $st->fetch();

  if ($u) {
    if (($owner && (int)$owner['id'] !== (int)$u['id']) || acc_login_email($u['id']) !== null) {
      $db->exec('COMMIT');
      out(409, array('error' => 'Этот адрес или кабинет уже связан с почтой для входа'));
    }
    $db->prepare('INSERT INTO email_identities (user_id, email) VALUES (?, ?)')->execute(array($u['id'], $email));
    $db->prepare('UPDATE email_codes SET code_hash = NULL WHERE email = ?')->execute(array($email));
    $db->exec('COMMIT');
    out(200, array('email' => $email));
  }

  $now = date('c');
  if (!$owner) {
    // SQLite сохраняет существующее ограничение NOT NULL на tg_id. Бот принимает только цифровые ID.
    $db->prepare('INSERT INTO users (tg_id, email, consent_at, created_at, seen_at) VALUES (?, ?, ?, ?, ?)')
      ->execute(array('email:' . bin2hex(random_bytes(16)), $email, $now, $now, $now));
    $id = (int)$db->lastInsertId();
    $db->prepare('INSERT INTO email_identities (user_id, email) VALUES (?, ?)')->execute(array($id, $email));
    $st = $db->prepare('SELECT * FROM users WHERE id = ?');
    $st->execute(array($id));
    $user = $st->fetch();
  } else {
    $user = $owner;
    $db->prepare('UPDATE users SET seen_at = ? WHERE id = ?')->execute(array($now, $user['id']));
  }
  $db->prepare('UPDATE email_codes SET code_hash = NULL WHERE email = ? AND scope = ?')->execute(array($email, ''));
  $session = acc_create_session($db, $user['id']);
  $db->exec('COMMIT');

  acc_session_cookie($session, !preg_match('~^http://localhost~', $origin));
  if (!$owner) acc_lead($user, 'account-signup', '', 'Регистрация в личном кабинете по почте, онбординг не пройден');
  client_log($db, $user, 'login', $owner ? 'Вход в кабинет по почте' : 'Регистрация в кабинете по почте');
  out(200, array('user' => public_user($user)));
}
