<?php
@ini_set('display_errors', '0');
// API личного кабинета /account/ (02.12.2026). Устройство — .site/specs/account.md.
// Вход — через бота @nikalimpbot: сайт выдаёт ссылку t.me/<бот>?start=login_<token>, воркер бота зовёт tg_confirm
// с секретом, получает код и шлёт его человеку в Telegram. Человек вводит код на сайте — сессия в cookie на 90 дней.
// Код защищает от подмены: чужой человек не может «войти» жертвой, отправив ей свою ссылку.
//
// Все действия — ?a=<действие>, тело — JSON (кроме загрузки аватарки). Ответ — JSON.
require __DIR__ . '/account-lib.php';
require __DIR__ . '/account-email.php';
require __DIR__ . '/collection-orders.php';
require __DIR__ . '/project-geo.php';
require __DIR__ . '/project-market.php';
require __DIR__ . '/clients.php';
require __DIR__ . '/brief.php';
require __DIR__ . '/reports.php';
require __DIR__ . '/admin-lib.php';

header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');

function out($code, $data) {
  header('Content-Type: application/json; charset=utf-8');
  http_response_code($code);
  echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  exit;
}

if (!class_exists('PDO') || !in_array('sqlite', PDO::getAvailableDrivers())) out(503, array('error' => 'Кабинет временно недоступен'));

$a = preg_replace('/[^a-z_]/', '', (string)acc_v($_GET['a'], ''));
$method = acc_v($_SERVER['REQUEST_METHOD'], 'GET');
$cfg = acc_cfg();
$bot = acc_v($cfg['bot_username'], 'nikalimpbot');

// Запросы из браузера — только со своего сайта. tg_confirm приходит от воркера бота без Origin.
$origin = acc_v($_SERVER['HTTP_ORIGIN'], '');
if ($origin && !preg_match('~^https?://(www\.)?nikalimp\.ru$|^http://localhost(:\d+)?$~', $origin)) out(403, array('error' => 'Запрещено'));

$in = array();
if ($method === 'POST' && stripos(acc_v($_SERVER['CONTENT_TYPE'], ''), 'application/json') !== false) {
  $in = json_decode(file_get_contents('php://input'), true);
  if (!is_array($in)) $in = array();
}
$db = acc_db();
$ip = acc_v($_SERVER['HTTP_X_REAL_IP'], acc_v($_SERVER['REMOTE_ADDR'], ''));

function norm_project_url($raw) {
  $s = trim((string)$raw);
  if ($s === '') return null;
  if (!preg_match('~^https?://~i', $s)) $s = 'https://' . $s;
  $p = @parse_url($s);
  $host = strtolower(preg_replace('/^www\./i', '', (string)acc_v($p['host'], '')));
  if ($host === '' || strpos($host, '.') === false || !preg_match('/^[a-z0-9.-]+$/', $host)) return null;
  return array('url' => 'https://' . $host . '/', 'host' => $host);
}

function user_projects($db, $u) {
  $st = $db->prepare('SELECT id, url, host, created_at, category, name, description FROM projects WHERE user_id = ? ORDER BY COALESCE(sort_order, 0) ASC, id ASC');
  $st->execute(array($u['id']));
  $rows = $st->fetchAll();
  if (empty($rows) && !empty($u['onboarding'])) {
    $ob = json_decode($u['onboarding'], true);
    if (is_array($ob) && !empty($ob['site'])) {
      $norm = norm_project_url($ob['site']);
      if ($norm) {
        try {
          $db->prepare('INSERT OR IGNORE INTO projects (user_id, url, host, created_at) VALUES (?, ?, ?, ?)')
            ->execute(array($u['id'], $norm['url'], $norm['host'], date('c')));
          $st->execute(array($u['id']));
          $rows = $st->fetchAll();
        } catch (Exception $e) {}
      }
    }
  }
  return array_map(function ($r) {
    return array('id' => (int)$r['id'], 'url' => $r['url'], 'host' => $r['host'], 'createdAt' => $r['created_at'], 'category' => $r['category'],
      'name' => $r['name'], 'description' => $r['description']);
  }, $rows);
}

function project_has_passport($userId, $project) {
  if (!$project) return false;
  static $grants;
  if ($grants === null) {
    $data = @file_get_contents(ACC_DIR . '/passport-access.json');
    $decoded = $data === false ? null : json_decode($data, true);
    $grants = is_array($decoded) ? $decoded : array();
  }
  $key = (int)$userId . '-' . (int)$project['id'];
  return ($grants[$key] ?? null) === $project['host'];
}

function need_passport_project($db, $userId, $projectId) {
  $project = geo_project($db, $userId, $projectId);
  if (!project_has_passport($userId, $project)) out(403, array('error' => 'Раздел доступен клиентам с паспортом проекта'));
  return $project;
}

function public_user($u) {
  return array(
    'id' => (int)$u['id'], 'tgUsername' => $u['tg_username'], 'tgName' => $u['tg_name'],
    'name' => $u['name'], 'email' => $u['email'], 'birthday' => $u['birthday'], 'avatar' => (int)$u['avatar'],
    'hasTelegram' => acc_has_telegram($u), 'loginEmail' => acc_login_email($u['id']),
    'projectLimit' => isset($u['project_limit']) ? (int)$u['project_limit'] : 2,
    'onboarding' => $u['onboarding'] ? json_decode($u['onboarding'], true) : null, 'onboardedAt' => $u['onboarded_at'],
    'createdAt' => $u['created_at'],
  );
}
function need_user() {
  $u = acc_user();
  if (!$u) out(401, array('error' => 'Войдите в кабинет'));
  return $u;
}
function need_post($method) { if ($method !== 'POST') out(405, array('error' => 'Метод не поддерживается')); }
function need_json_post($method) {
  need_post($method);
  $mediaType = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '', 2)[0]));
  if ($mediaType !== 'application/json') out(415, array('error' => 'Ожидается JSON'));
}
function project_category($value) {
  if ($value === null || $value === '') return null;
  $file = dirname(__DIR__) . '/account/categories.json';
  $categories = is_file($file) ? json_decode(file_get_contents($file), true) : null;
  if (!is_array($categories)) out(503, array('error' => 'Список категорий временно недоступен'));
  if (!is_string($value) || !isset($categories[$value])) out(400, array('error' => 'Выберите категорию из списка'));
  return $value;
}
function rate($db, $ip, $max) {
  // Не больше $max начатых входов в час с одного IP
  $st = $db->prepare('SELECT COUNT(*) FROM logins WHERE ip = ? AND created_at > ?');
  $st->execute(array($ip, time() - 3600));
  if ((int)$st->fetchColumn() >= $max) out(429, array('error' => 'Слишком много попыток, подождите час'));
}

switch ($a) {

  // --- Вход -------------------------------------------------------------------------------------------
  case 'email_start':
  case 'email_verify':
    need_json_post($method);
    if ($a === 'email_start') acc_email_start($db, $cfg, $in);
    acc_email_verify($db, $in, $origin);
    break;

  case 'login_start':
  case 'telegram_link_start':
    $scope = '';
    if ($a === 'telegram_link_start') {
      need_json_post($method);
      $u = need_user();
      if (acc_has_telegram($u)) out(409, array('error' => 'Telegram уже подтверждён'));
      $scope = hash('sha256', $_COOKIE[ACC_COOKIE]);
      if (!acc_recent_session($db, $scope)) {
        out(403, array('error' => 'Войдите по почте снова, затем подтвердите Telegram в профиле.'));
      }
    } else {
      need_post($method);
    }
    rate($db, $ip, 20);
    $db->prepare('DELETE FROM logins WHERE created_at < ?')->execute(array(time() - 86400));
    $token = bin2hex(random_bytes(12));
    $db->prepare('INSERT INTO logins (token, created_at, ip, link_scope) VALUES (?, ?, ?, ?)')->execute(array($token, time(), $ip, $scope));
    out(200, array('token' => $token, 'link' => 'https://t.me/' . $bot . '?start=login_' . $token));

  case 'tg_confirm':
    // Зовёт воркер бота: заголовок X-Bot-Secret, тело {token, tg_id, username, name}. Ответ — код для человека.
    need_post($method);
    $secret = (string)acc_v($cfg['bot_secret'], '');
    if ($secret === '' || !hash_equals($secret, (string)acc_v($_SERVER['HTTP_X_BOT_SECRET'], ''))) out(403, array('error' => 'Запрещено'));
    $token = preg_replace('/[^a-f0-9]/', '', (string)acc_v($in['token'], ''));
    $tgId = preg_replace('/[^0-9]/', '', (string)acc_v($in['tg_id'], ''));
    if (!$tgId) out(400, array('error' => 'Нет данных пользователя Telegram'));
    $code = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);
    $st = $db->prepare("UPDATE logins SET tg_id = ?, tg_username = ?, tg_name = ?, code_hash = ?, attempts = 0, created_at = ?
      WHERE token = ? AND used = 0 AND created_at > ? AND (link_scope = '' OR code_hash IS NULL)");
    $st->execute(array($tgId, acc_clean(acc_v($in['username'], ''), 64), acc_clean(acc_v($in['name'], ''), 80), hash('sha256', $token . $code), time(), $token, time() - 900));
    if (!$st->rowCount()) out(404, array('error' => 'Ссылка больше не действует. Запросите новый код на сайте.'));
    $st = $db->prepare('SELECT link_scope FROM logins WHERE token = ?');
    $st->execute(array($token));
    if ($st->fetchColumn() !== '') out(200, array('code' => $code));
    // Ссылка для кнопки в боте: код уже введён, человеку остаётся дать согласие. Данные — в хэше, в логи сервера не попадают.
    out(200, array('code' => $code, 'link' => 'https://nikalimp.ru/cabinet/#login=' . $token . '-' . $code));

  case 'login_verify':
  case 'telegram_link_verify':
    $scope = '';
    $link = $a === 'telegram_link_verify';
    if ($link) {
      need_json_post($method);
      need_user();
      $scope = hash('sha256', $_COOKIE[ACC_COOKIE]);
    } else {
      need_post($method);
      if (acc_v($in['consent']) !== true) out(400, array('error' => 'Поставьте галочку согласия на обработку персональных данных'));
    }
    $token = $in['token'] ?? '';
    $code = $in['code'] ?? '';
    if (!is_string($token) || !preg_match('/\A[0-9a-f]{24}\z/', $token) || !is_string($code) || !preg_match('/\A[0-9]{6}\z/', $code)) {
      out(400, array('error' => 'Введите 6 цифр из сообщения бота'));
    }
    $db->exec('BEGIN IMMEDIATE');
    $user = $link ? acc_user() : null;
    $st = $db->prepare('SELECT * FROM logins WHERE token = ? AND link_scope = ? AND used = 0 AND created_at > ?');
    $st->execute(array($token, $scope, time() - 600));
    $row = $st->fetch();
    if (!$row || !$row['code_hash']) {
      $db->exec('ROLLBACK');
      out(400, array('error' => 'Код недоступен. Откройте бота или запросите новый код.'));
    }
    if ($row['attempts'] >= 5) {
      $db->exec('ROLLBACK');
      out(429, array('error' => 'Пять неверных попыток. Запросите новый код.'));
    }
    if (!hash_equals($row['code_hash'], hash('sha256', $token . $code))) {
      $db->prepare('UPDATE logins SET attempts = attempts + 1 WHERE token = ?')->execute(array($token));
      $db->exec('COMMIT');
      usleep(300000);
      out(400, array('error' => 'Код не подходит'));
    }

    $st = $db->prepare('SELECT * FROM users WHERE tg_id = ?');
    $st->execute(array($row['tg_id']));
    $u = $st->fetch();
    $db->prepare('UPDATE logins SET used = 1 WHERE token = ?')->execute(array($token));
    if ($link) {
      if (!$user) {
        $db->exec('ROLLBACK');
        out(401, array('error' => 'Войдите в кабинет'));
      }
      if ($u || acc_has_telegram($user)) {
        $db->exec('COMMIT');
        out(409, array('error' => $u ? 'Этот Telegram уже связан с кабинетом. Войдите через него, чтобы открыть тот кабинет.' : 'Telegram уже подтверждён'));
      }
      $db->prepare('UPDATE users SET tg_id = ?, tg_username = ?, tg_name = ? WHERE id = ?')
        ->execute(array($row['tg_id'], $row['tg_username'], $row['tg_name'], $user['id']));
      $st->execute(array($row['tg_id']));
      $u = $st->fetch();
      $db->exec('COMMIT');
      client_log($db, $u, 'profile', 'Подтверждён Telegram');
      out(200, array('user' => public_user($u)));
    }
    $isNew = !$u;
    $now = date('c');
    if ($u) {
      $db->prepare('UPDATE users SET tg_username = ?, tg_name = ?, seen_at = ? WHERE id = ?')->execute(array($row['tg_username'], $row['tg_name'], $now, $u['id']));
    } else {
      $db->prepare('INSERT INTO users (tg_id, tg_username, tg_name, consent_at, created_at, seen_at) VALUES (?, ?, ?, ?, ?, ?)')
        ->execute(array($row['tg_id'], $row['tg_username'], $row['tg_name'], $now, $now, $now));
    }
    $session = acc_create_session($db, $u['id'] ?? $db->lastInsertId());
    $st->execute(array($row['tg_id']));
    $u = $st->fetch();
    $db->exec('COMMIT');
    if ($isNew) {
      acc_lead($u, 'account-signup', '', 'Регистрация в личном кабинете, онбординг не пройден');
      studio_notify_signup($u, 'Telegram');
    }
    acc_session_cookie($session, !preg_match('~^http://localhost~', $origin));
    client_log($db, $u, 'login', $u['onboarded_at'] ? 'Вход в кабинет' : 'Регистрация в кабинете');
    out(200, array('user' => public_user($u)));

  case 'tg_webapp_login':
    // Автовход из Telegram Mini App: проверяем подпись initData (HMAC-SHA256) токеном бота
    need_post($method);
    $initData = (string)acc_v($in['initData'], '');
    $botToken = (string)acc_v($cfg['bot_token'], '');
    if ($botToken === '' && is_file(LEADS_DIR . '/config.php')) {
      $lcfg = include LEADS_DIR . '/config.php';
      if (is_array($lcfg)) $botToken = (string)acc_v($lcfg['bot_token'], '');
    }
    if ($initData === '' || $botToken === '') out(400, array('error' => 'Mini App не настроен'));
    parse_str($initData, $params);
    $hash = (string)acc_v($params['hash'], '');
    unset($params['hash']);
    ksort($params);
    $lines = array();
    foreach ($params as $k => $v) $lines[] = $k . '=' . $v;
    $secretKey = hash_hmac('sha256', $botToken, 'WebAppData', true);
    $calcHash = hash_hmac('sha256', implode("\n", $lines), $secretKey);
    if ($hash === '' || !hash_equals($calcHash, $hash)) out(403, array('error' => 'Неверная подпись Telegram'));
    $authDate = (int)acc_v($params['auth_date'], 0);
    if ($authDate <= 0 || abs(time() - $authDate) > 86400) out(403, array('error' => 'Сессия Telegram устарела'));
    $tgUser = json_decode((string)acc_v($params['user'], ''), true);
    $tgId = preg_replace('/[^0-9]/', '', (string)acc_v($tgUser['id'], ''));
    if ($tgId === '') out(400, array('error' => 'Нет данных пользователя Telegram'));
    $tgUsername = acc_clean(acc_v($tgUser['username'], ''), 64);
    $tgName = acc_clean(trim((string)acc_v($tgUser['first_name'], '') . ' ' . (string)acc_v($tgUser['last_name'], '')), 80);

    $st = $db->prepare('SELECT * FROM users WHERE tg_id = ?');
    $st->execute(array($tgId));
    $u = $st->fetch();
    $now = date('c');
    if ($u) {
      $db->prepare('UPDATE users SET tg_username = ?, tg_name = ?, seen_at = ? WHERE id = ?')->execute(array($tgUsername, $tgName, $now, $u['id']));
    } else {
      $db->prepare('INSERT INTO users (tg_id, tg_username, tg_name, consent_at, created_at, seen_at) VALUES (?, ?, ?, ?, ?, ?)')
        ->execute(array($tgId, $tgUsername, $tgName, $now, $now, $now));
      $st->execute(array($tgId));
      $u = $st->fetch();
      acc_lead($u, 'account-signup-tma', '', 'Регистрация через Telegram Mini App');
      studio_notify_signup($u, 'Telegram Mini App');
    }
    acc_session_cookie(acc_create_session($db, $u['id']), true, 'None');
    $st->execute(array($tgId));
    $u = $st->fetch();
    client_log($db, $u, 'login', 'Вход через Telegram Mini App');
    out(200, array('user' => public_user($u), 'projects' => user_projects($db, $u), 'access' => acc_v($cfg['access'], new stdClass())));

  case 'tg_group_msg':
    // Входящее сообщение из рабочей группы команды (зовёт воркер @nikalimpbot с X-Bot-Secret)
    need_post($method);
    $secret = (string)acc_v($cfg['bot_secret'], '');
    if ($secret === '' || !hash_equals($secret, (string)acc_v($_SERVER['HTTP_X_BOT_SECRET'], ''))) out(403, array('error' => 'Запрещено'));
    require_once __DIR__ . '/studio-group.php';
    $res = studio_group_ingest($db, $in);
    $code = isset($res['status']) ? (int)$res['status'] : 200;
    unset($res['status']);
    out($code, $res);

  case 'tg_summary':
    // Компактный JSON (до 1024 байт) для HTML-виджета клиента в Telegram-боте
    need_post($method);
    $secret = (string)acc_v($cfg['bot_secret'], '');
    if ($secret === '' || !hash_equals($secret, (string)acc_v($_SERVER['HTTP_X_BOT_SECRET'], ''))) out(403, array('error' => 'Запрещено'));
    $tgId = preg_replace('/[^0-9]/', '', (string)acc_v($in['tg_id'], ''));
    $st = $db->prepare('SELECT * FROM users WHERE tg_id = ?');
    $st->execute(array($tgId));
    $u = $st->fetch();
    if (!$u) out(200, array('found' => false));
    $projs = user_projects($db, $u);
    $items = array();
    foreach (array_slice($projs, 0, 5) as $pr) {
      $score = null;
      $sa = $db->prepare('SELECT score FROM audits WHERE user_id = ? AND (project_id = ? OR (project_id = 0 AND LOWER(url) LIKE ?)) ORDER BY id DESC LIMIT 1');
      $sa->execute(array($u['id'], $pr['id'], '%' . $pr['host'] . '%'));
      $sc = $sa->fetchColumn();
      if ($sc !== false) $score = (int)$sc;
      $clicks = 0; $imp = 0; $pos = 0;
      $fp = ACC_DIR . '/snapshots/' . (int)$u['id'] . '-' . (int)$pr['id'] . '.json';
      if (is_file($fp)) {
        $snap = json_decode(file_get_contents($fp), true);
        $sources = is_array(acc_v($snap['analytics']['sources'])) ? $snap['analytics']['sources'] : array();
        $wPos = 0; $wImp = 0;
        foreach ($sources as $s) {
          $clicks += (int)acc_v($s['clicks'], 0);
          $si = (int)acc_v($s['impressions'], 0);
          $imp += $si;
          $sp = (float)acc_v($s['position'], 0);
          if ($sp > 0 && $si > 0) { $wPos += $sp * $si; $wImp += $si; }
        }
        if ($wImp > 0) $pos = round($wPos / $wImp, 1);
      }
      // [host, score, clicks, impressions, avgPosition]
      $items[] = array($pr['host'], $score, $clicks, $imp, $pos);
    }
    out(200, array('found' => true, 'data' => array('u' => date('d.m H:i'), 'p' => $items)));

  case 'logout':
    need_post($method);
    $tok = (string)acc_v($_COOKIE[ACC_COOKIE], '');
    if ($tok) {
      $db->prepare('DELETE FROM sessions WHERE hash = ?')->execute(array(hash('sha256', $tok)));
      studio_session_end($db, hash('sha256', $tok));
    }
    setcookie(ACC_COOKIE, '', array('expires' => 1, 'path' => '/', 'secure' => true, 'httponly' => true, 'samesite' => 'Lax'));
    out(200, array('ok' => true));

  // --- Карточка клиента и колокольчик --------------------------------------------------------------------
  case 'prospect':
    // Аудит до входа: заводим карточку посетителя (cookie nk_cid) и сохраняем итог проверки. Без контакта и без IP.
    need_post($method);
    $norm = norm_project_url(acc_v($in['site'], ''));
    if (!$norm) out(400, array('error' => 'Укажите адрес сайта, например example.ru'));
    if (!client_rate($db, 'prospect', 5)) out(429, array('error' => 'Слишком много проверок с вашего адреса. Попробуйте через час.'));
    $me = acc_user();
    $c = $me ? client_for_user($db, $me) : client_from_cookie($db, true, 'audit');
    if (empty($c['site'])) $db->prepare('UPDATE clients SET site = ? WHERE id = ?')->execute(array($norm['host'], $c['id']));
    $score = max(0, min(100, (int)acc_v($in['score'], 0)));
    $fails = max(0, min(99, (int)acc_v($in['fails'], 0)));
    $warns = max(0, min(99, (int)acc_v($in['warns'], 0)));
    $top = array_slice(array_map(function ($t) { return acc_clean($t, 120); }, array_filter((array)acc_v($in['top'], array()), 'is_string')), 0, 8);
    client_event($db, $c['id'], 'audit', 'Аудит ' . $norm['host'] . ': ' . $score . ' из 100', implode('; ', $top),
      array('score' => $score, 'fails' => $fails, 'warns' => $warns, 'site' => $norm['host'], 'guest' => !$me));
    out(200, array('ok' => true));

  case 'events':
    $u = need_user();
    $c = client_for_user($db, $u);
    $items = client_events_list($db, $c['id']);
    $unread = 0;
    foreach ($items as $it) if ($it['author'] === 'nik' && !$it['read_at']) $unread++;
    out(200, array('items' => $items, 'unread' => $unread));

  case 'events_read':
    need_post($method);
    $u = need_user();
    $c = client_for_user($db, $u);
    $db->prepare("UPDATE client_events SET read_at = ? WHERE client_id = ? AND read_at IS NULL")->execute(array(date('c'), $c['id']));
    out(200, array('ok' => true));

  case 'client_message':
    // Сообщение Ника в колокольчик клиента. Зовёт CRM (NikitOS) с заголовком X-Bot-Secret. Тело: {user_id | client_id, title, text}.
    need_post($method);
    $secret = (string)acc_v($cfg['bot_secret'], '');
    if ($secret === '' || !hash_equals($secret, (string)acc_v($_SERVER['HTTP_X_BOT_SECRET'], ''))) out(403, array('error' => 'Запрещено'));
    clients_db($db);
    $c = null;
    if ((int)acc_v($in['client_id'], 0) > 0) $c = client_by($db, 'id', (int)$in['client_id']);
    elseif ((int)acc_v($in['user_id'], 0) > 0) {
      $st = $db->prepare('SELECT * FROM users WHERE id = ?');
      $st->execute(array((int)$in['user_id']));
      $target = $st->fetch();
      if ($target) $c = client_for_user($db, $target);
    }
    if (!$c) out(404, array('error' => 'Клиент не найден'));
    $text = acc_clean(acc_v($in['text'], ''), 2000);
    if ($text === '') out(400, array('error' => 'Пустое сообщение'));
    client_event($db, $c['id'], 'message', acc_clean(acc_v($in['title'], 'Сообщение от Никиты'), 200), $text, null, 'nik');
    out(200, array('ok' => true, 'client_id' => (int)$c['id']));

  // --- Бриф на новый сайт ------------------------------------------------------------------------------
  case 'brief':
    need_post($method);
    if (acc_v($in['consent']) !== true) out(400, array('error' => 'Поставьте галочку согласия на обработку персональных данных'));
    list($d, $err) = brief_clean($in);
    if ($err) out(400, array('error' => $err));
    if (!client_rate($db, 'brief', 3)) out(429, array('error' => 'Слишком много брифов подряд. Попробуйте через час.'));
    clients_db($db);
    brief_db($db);
    $me = acc_user();
    if ($me) {
      // Пользователь кабинета: бриф сразу в его карточку и онбординг, активация не нужна
      if (!$me['onboarded_at']) $db->prepare('UPDATE users SET onboarding = ?, onboarded_at = ? WHERE id = ?')->execute(array(brief_onboarding($d), date('c'), $me['id']));
      acc_lead($me, 'brief-site', $d['current'], brief_task($d));
      client_log($db, $me, 'brief', 'Бриф на сайт: ' . $d['type'], brief_task($d));
      studio_notify_brief($d, $me);
      out(200, array('ok' => true, 'activated' => true, 'projects' => user_projects($db, $me)));
    }
    if (!preg_match('/^[A-Za-z0-9_]{5,32}$/', $d['telegram'])) out(400, array('error' => 'Укажите ник в Telegram, например @nikalimp'));
    $c = client_from_cookie($db, true, 'brief');
    $db->prepare('UPDATE clients SET name = COALESCE(name, ?), contact = COALESCE(contact, ?), site = COALESCE(site, ?), updated_at = ? WHERE id = ?')
      ->execute(array($d['name'] !== '' ? $d['name'] : null, '@' . $d['telegram'], $d['current'] !== '' ? $d['current'] : null, date('c'), $c['id']));
    client_event($db, $c['id'], 'brief', 'Бриф на сайт: ' . $d['type'], brief_task($d));
    brief_lead($d);
    studio_notify_brief($d);
    $token = bin2hex(random_bytes(12));
    $db->prepare('INSERT INTO briefs (token, client_id, data, tg_username, created_at) VALUES (?, ?, ?, ?, ?)')
      ->execute(array($token, $c['id'], json_encode($d, JSON_UNESCAPED_UNICODE), $d['telegram'], time()));
    out(200, array('ok' => true, 'activated' => false, 'link' => 'https://t.me/' . $bot . '?start=brief_' . $token));

  case 'brief_activate':
    // Зовёт воркер бота: X-Bot-Secret, тело {token, tg_id, username, name}. Ответ — одноразовая ссылка входа для человека.
    need_post($method);
    $secret = (string)acc_v($cfg['bot_secret'], '');
    if ($secret === '' || !hash_equals($secret, (string)acc_v($_SERVER['HTTP_X_BOT_SECRET'], ''))) out(403, array('error' => 'Запрещено'));
    clients_db($db);
    brief_db($db);
    $token = preg_replace('/[^a-f0-9]/', '', (string)acc_v($in['token'], ''));
    $tgId = preg_replace('/[^0-9]/', '', (string)acc_v($in['tg_id'], ''));
    $st = $db->prepare('SELECT * FROM briefs WHERE token = ? AND created_at > ?');
    $st->execute(array($token, time() - 30 * 86400));
    $b = $st->fetch();
    if (!$tgId || !$b) out(404, array('error' => 'Ссылка устарела. Заполните бриф на nikalimp.ru/brief/ ещё раз или войдите в кабинет на сайте.'));
    if ($b['user_id']) {
      $st = $db->prepare('SELECT tg_id FROM users WHERE id = ?');
      $st->execute(array($b['user_id']));
      if ((string)$st->fetchColumn() !== $tgId) out(403, array('error' => 'Этот бриф уже привязан к другому аккаунту Telegram.'));
    }
    $d = json_decode($b['data'], true);
    $username = acc_clean(acc_v($in['username'], ''), 64);
    $name = acc_clean(acc_v($in['name'], ''), 80);
    $now = date('c');
    $st = $db->prepare('SELECT * FROM users WHERE tg_id = ?');
    $st->execute(array($tgId));
    $u = $st->fetch();
    $isNewBriefUser = !$u;
    if ($u) {
      $db->prepare('UPDATE users SET tg_username = ?, tg_name = ?, seen_at = ? WHERE id = ?')->execute(array($username, $name, $now, $u['id']));
      if (!$u['onboarded_at']) $db->prepare('UPDATE users SET onboarding = ?, onboarded_at = ? WHERE id = ?')->execute(array(brief_onboarding($d), $now, $u['id']));
    } else {
      // Согласие дано в форме брифа
      $db->prepare('INSERT INTO users (tg_id, tg_username, tg_name, name, email, onboarding, onboarded_at, consent_at, created_at, seen_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
        ->execute(array($tgId, $username, $name, $d['name'] !== '' ? $d['name'] : null, $d['email'] !== '' ? $d['email'] : null, brief_onboarding($d), $now, $now, $now, $now));
    }
    $st->execute(array($tgId));
    $u = $st->fetch();
    if ($isNewBriefUser && $u) studio_notify_signup($u, 'бриф');
    // Карточка: гостевая карточка брифа становится карточкой пользователя (или сливается с уже существующей)
    $own = client_by($db, 'user_id', $u['id']);
    if ($own) brief_merge_cards($db, (int)$b['client_id'], (int)$own['id']);
    else $db->prepare('UPDATE clients SET user_id = ? WHERE id = ? AND user_id IS NULL')->execute(array($u['id'], $b['client_id']));
    $card = client_for_user($db, $u);
    client_event($db, $card['id'], 'login', 'Кабинет активирован через Telegram');
    $magic = bin2hex(random_bytes(16));
    $db->prepare('UPDATE briefs SET user_id = ?, activated_at = COALESCE(activated_at, ?), magic_hash = ?, magic_expires = ? WHERE token = ?')
      ->execute(array($u['id'], time(), hash('sha256', $magic), time() + 900, $token));
    out(200, array('ok' => true, 'link' => 'https://nikalimp.ru/cabinet/?magic=' . $magic));

  case 'magic_login':
    // Вход по одноразовой ссылке из бота (15 минут, один раз).
    need_post($method);
    brief_db($db);
    $magic = preg_replace('/[^a-f0-9]/', '', (string)acc_v($in['token'], ''));
    if (strlen($magic) !== 32) out(400, array('error' => 'Ссылка входа некорректна'));
    $st = $db->prepare('SELECT * FROM briefs WHERE magic_hash = ? AND magic_expires > ?');
    $st->execute(array(hash('sha256', $magic), time()));
    $b = $st->fetch();
    if (!$b || !$b['user_id']) out(400, array('error' => 'Ссылка входа устарела. Откройте бота и нажмите «Открыть кабинет» ещё раз или войдите по коду.'));
    $db->prepare('UPDATE briefs SET magic_hash = NULL, magic_expires = NULL WHERE token = ?')->execute(array($b['token']));
    $st = $db->prepare('SELECT * FROM users WHERE id = ?');
    $st->execute(array($b['user_id']));
    $u = $st->fetch();
    if (!$u) out(400, array('error' => 'Пользователь не найден'));
    acc_session_cookie(acc_create_session($db, $u['id']), !preg_match('~^http://localhost~', $origin));
    out(200, array('user' => public_user($u), 'projects' => user_projects($db, $u)));

  // --- Профиль ----------------------------------------------------------------------------------------
  case 'me':
    $u = acc_user();
    if (!$u) out(200, array('user' => null, 'bot' => $bot));
    $db->prepare('UPDATE users SET seen_at = ? WHERE id = ?')->execute(array(date('c'), $u['id']));
    out(200, array(
      'user' => public_user($u),
      'bot' => $bot,
      'access' => acc_v($cfg['access'], new stdClass()),
      'projects' => user_projects($db, $u),
      'isMasterAdmin' => reports_is_master_admin($u, $cfg),
      // Пункт меню «Студия». Только скрывает пункт, доступ решает admin.php (specs/studio.md §7.3).
      'studio' => studio_is_staff($u),
      'studioAdmin' => studio_role($u) === 'admin',
    ));

  case 'onboarding':
    need_post($method);
    $u = need_user();
    $goal = acc_v($in['goal'], '') === 'site' ? 'site' : 'audit';
    $data = array('goal' => $goal);
    if ($goal === 'audit') {
      $data['site'] = acc_clean(acc_v($in['site'], ''), 200);
      $data['target'] = acc_clean(acc_v($in['target'], ''), 200);
      if ($data['site'] === '') out(400, array('error' => 'Укажите адрес сайта'));
      $task = 'Хочет аудит' . ($data['target'] !== '' ? '. Цель продвижения: ' . $data['target'] : '');
    } else {
      $data['sphere'] = acc_clean(acc_v($in['sphere'], ''), 200);
      $data['type'] = acc_clean(acc_v($in['type'], ''), 100);
      $data['features'] = array_slice(array_map(function ($f) { return acc_clean($f, 100); }, (array)acc_v($in['features'], array())), 0, 12);
      $data['other'] = acc_clean(acc_v($in['other'], ''), 300);
      $data['site'] = '';
      $task = 'Хочет сайт. Сфера: ' . $data['sphere'] . '. Тип: ' . $data['type'] . '. Функции: ' . implode(', ', $data['features']) . ($data['other'] ? '. Другое: ' . $data['other'] : '');
    }
    $first = !$u['onboarded_at'];
    $db->prepare('UPDATE users SET onboarding = ?, onboarded_at = ? WHERE id = ?')->execute(array(json_encode($data, JSON_UNESCAPED_UNICODE), date('c'), $u['id']));
    if (!empty($data['site'])) {
      $norm = norm_project_url($data['site']);
      if ($norm) {
        $db->prepare('INSERT OR IGNORE INTO projects (user_id, url, host, created_at) VALUES (?, ?, ?, ?)')
          ->execute(array($u['id'], $norm['url'], $norm['host'], date('c')));
      }
    }
    if ($first) acc_lead($u, $goal === 'audit' ? 'account-audit' : 'account-site', $data['site'], $task);
    if ($first) client_log($db, $u, 'onboarding', $goal === 'audit' ? 'Кабинет настроен для аудита ' . $data['site'] : 'Рассказали о будущем сайте', $task);
    out(200, array('ok' => true, 'projects' => user_projects($db, $u)));

  case 'profile':
    need_post($method);
    $u = need_user();
    $email = $in['email'] ?? '';
    if (!is_string($email)) out(400, array('error' => 'Похоже, в почте ошибка'));
    $email = trim($email);
    if ($email !== '' && (strlen($email) > 254 || !filter_var($email, FILTER_VALIDATE_EMAIL))) out(400, array('error' => 'Похоже, в почте ошибка'));
    $bd = (string)acc_v($in['birthday'], '');
    if ($bd !== '' && (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $bd) || $bd > date('Y-m-d') || $bd < '1900-01-01')) out(400, array('error' => 'Проверьте дату рождения'));
    $db->prepare('UPDATE users SET name = ?, email = ?, birthday = ? WHERE id = ?')->execute(array(acc_clean(acc_v($in['name'], ''), 80), $email, $bd, $u['id']));
    out(200, array('ok' => true));

  case 'avatar':
    $u = need_user();
    $file = ACC_DIR . '/avatars/' . (int)$u['id'] . '.jpg';
    if ($method === 'GET') {
      if (!is_file($file)) { http_response_code(404); exit; }
      header('Content-Type: image/jpeg');
      readfile($file);
      exit;
    }
    if (acc_v($in['remove']) === true) { @unlink($file); $db->prepare('UPDATE users SET avatar = 0 WHERE id = ?')->execute(array($u['id'])); out(200, array('ok' => true)); }
    $f = acc_v($_FILES['file']);
    if (!$f || $f['error'] !== UPLOAD_ERR_OK || $f['size'] > 5 * 1024 * 1024) out(400, array('error' => 'Картинка до 5 МБ'));
    $info = @getimagesize($f['tmp_name']);
    if (!$info || !in_array($info[2], array(IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP))) out(400, array('error' => 'Подойдёт JPG, PNG или WebP'));
    $src = @imagecreatefromstring(file_get_contents($f['tmp_name']));
    if (!$src) out(400, array('error' => 'Не получилось открыть картинку'));
    $side = min(imagesx($src), imagesy($src));
    $dst = imagecreatetruecolor(256, 256);
    imagecopyresampled($dst, $src, 0, 0, (int)((imagesx($src) - $side) / 2), (int)((imagesy($src) - $side) / 2), 256, 256, $side, $side);
    @mkdir(ACC_DIR . '/avatars', 0700, true);
    imagejpeg($dst, $file, 85);
    $db->prepare('UPDATE users SET avatar = ? WHERE id = ?')->execute(array(time(), $u['id']));
    out(200, array('ok' => true, 'avatar' => time()));

  // --- Проекты пользователя (лимит задаётся в users.project_limit; 0 = безлимит) ----------------------
  case 'projects':
    $u = need_user();
    $limit = isset($u['project_limit']) ? (int)$u['project_limit'] : 2;
    out(200, array('projects' => user_projects($db, $u), 'limit' => $limit));

  case 'project_add':
    need_post($method);
    $u = need_user();
    $list = user_projects($db, $u);
    $limit = isset($u['project_limit']) ? (int)$u['project_limit'] : 2;
    if ($limit > 0 && count($list) >= $limit) out(402, array('error' => 'Достигнут лимит проектов (' . $limit . '). Напишите в Telegram для расширения.'));
    $norm = norm_project_url(acc_v($in['url'], ''));
    if (!$norm) out(400, array('error' => 'Укажите корректный адрес сайта, например example.ru'));
    $category = project_category(acc_v($in['category'], null));
    $name = geo_clean($in['name'] ?? null, 100);
    $description = geo_clean($in['description'] ?? null, 400);
    try {
      $db->prepare('INSERT INTO projects (user_id, url, host, created_at, category, name, description) VALUES (?, ?, ?, ?, ?, ?, ?)')
        ->execute(array($u['id'], $norm['url'], $norm['host'], date('c'), $category, $name, $description));
    } catch (Exception $e) {
      out(409, array('error' => 'Этот сайт уже добавлен в проекты'));
    }
    $newId = (int)$db->lastInsertId();
    acc_lead($u, 'account-project', $norm['url'], 'Добавлен проект в ЛК: ' . $norm['host']);
    client_log($db, $u, 'project', 'Добавлен сайт ' . $norm['host']);
    out(200, array('ok' => true, 'id' => $newId, 'projects' => user_projects($db, $u)));

  case 'project_category':
    need_post($method);
    $u = need_user();
    $pid = (int)acc_v($in['id'], 0);
    $category = project_category(acc_v($in['category'], null));
    $st = $db->prepare('UPDATE projects SET category = ? WHERE id = ? AND user_id = ?');
    $st->execute(array($category, $pid, $u['id']));
    if (!$st->rowCount()) out(404, array('error' => 'Проект не найден'));
    out(200, array('ok' => true, 'category' => $category));

  case 'project_update':
    need_post($method);
    $u = need_user();
    $pid = (int)acc_v($in['id'], 0);
    $category = project_category(acc_v($in['category'], null));
    $name = geo_clean($in['name'] ?? null, 100);
    $description = geo_clean($in['description'] ?? null, 400);
    $st = $db->prepare('UPDATE projects SET name = ?, description = ?, category = ? WHERE id = ? AND user_id = ?');
    $st->execute(array($name, $description, $category, $pid, $u['id']));
    if (!$st->rowCount()) {
      $chk = $db->prepare('SELECT id FROM projects WHERE id = ? AND user_id = ?');
      $chk->execute(array($pid, $u['id']));
      if (!$chk->fetchColumn()) out(404, array('error' => 'Проект не найден'));
    }
    out(200, array('ok' => true, 'projects' => user_projects($db, $u)));

  case 'project_reorder':
    need_post($method);
    $u = need_user();
    $ids = acc_v($in['ids'], array());
    if (!is_array($ids) || empty($ids) || count($ids) > 200) out(400, array('error' => 'Некорректный порядок проектов'));
    $st = $db->prepare('UPDATE projects SET sort_order = ? WHERE id = ? AND user_id = ?');
    $pos = 0;
    foreach ($ids as $rawId) {
      $st->execute(array($pos++, (int)$rawId, $u['id']));
    }
    out(200, array('ok' => true, 'projects' => user_projects($db, $u)));

  case 'project_delete':
    need_post($method);
    $u = need_user();
    $pid = (int)acc_v($in['id'], 0);
    $db->prepare('DELETE FROM projects WHERE id = ? AND user_id = ?')->execute(array($pid, $u['id']));
    out(200, array('ok' => true, 'projects' => user_projects($db, $u)));

  case 'cart':
    $u = need_user();
    collection_orders_db($db);
    out(200, array('items' => collection_rows($db, $u['id'])));

  case 'cart_item':
    need_post($method);
    $u = need_user();
    $pid = (int)acc_v($in['project_id'], 0);
    $item = acc_v($in['item'], '');
    $command = acc_v($in['command'], '');
    $isService = is_string($item) && strpos($item, 'service:') === 0;
    $catalog = collection_catalog();
    $services = account_services();
    if (!is_string($item) || !($isService ? isset($services[substr($item, 8)]) : isset($catalog[$item]))) out(400, array('error' => 'Заказ не найден'));
    if (!in_array($command, $isService ? array('choose', 'remove') : array('choose', 'remove', 'ready', 'unready'), true)) out(400, array('error' => 'Неизвестное действие'));
    if (!$isService && $command !== 'remove') {
      need_passport_project($db, $u['id'], $pid);
    } elseif (!$isService || $pid !== 0) {
      geo_project($db, $u['id'], $pid);
    }
    collection_orders_db($db);
    collection_update($db, $u['id'], $pid, $item, $command, acc_clean(acc_v($in['note'], ''), 160), acc_v($in['selection'], ''));
    if ($command === 'choose') {
      $rows = collection_rows($db, $u['id']);
      $sel = array();
      $title = $isService ? $services[substr($item, 8)] : $catalog[$item]['title'];
      $projHost = '';
      foreach ($rows as $row) {
        if ($row['item'] === $item && $row['projectId'] === $pid && $row['phase'] === 'selected' && !empty($row['selection'])) {
          $sel[] = $row['selection'];
          if (!empty($row['host'])) $projHost = $row['host'];
        }
      }
      if (!empty($sel)) {
        $db->prepare("UPDATE collection_orders SET phase = 'working', updated_at = ? WHERE user_id = ? AND project_id = ? AND item = ? AND phase = 'selected'")
          ->execute(array(date('c'), $u['id'], $pid, $item));
        $label = $isService ? $title : ('Коллекция «' . $title . '»');
        acc_lead_merged($u, 'account-order', $projHost, $label . ($projHost ? ' (' . $projHost . ')' : ''));
        client_log($db, $u, 'order', 'Заявка: ' . $label . ($projHost ? ' (' . $projHost . ')' : ''), 'Мы напишем вам в Telegram в течение рабочего дня.');
      }
    }
    out(200, array('items' => collection_rows($db, $u['id'])));

  case 'cart_checkout':
    need_post($method);
    $u = need_user();
    $selection = acc_v($in['selection'], array());
    if (!is_array($selection) || !$selection || count($selection) > 300) out(400, array('error' => 'Заказ пуст или содержит слишком много позиций'));
    foreach ($selection as $token) {
      if (!is_string($token) || !preg_match('/^[a-f0-9]{24}$/D', $token)) out(400, array('error' => 'Обновите заказ и попробуйте ещё раз'));
    }
    collection_orders_db($db);
    foreach (collection_rows($db, $u['id']) as $row) {
      if ($row['phase'] === 'selected' && strpos($row['item'], 'service:') !== 0 && in_array($row['selection'], $selection, true)
          && !project_has_passport($u['id'], array('id' => $row['projectId'], 'host' => $row['host']))) {
        out(403, array('error' => 'Коллекции доступны клиентам с паспортом проекта'));
      }
    }
    try {
      collection_submit($db, $u, $selection);
    } catch (Throwable $e) {
      out(503, array('error' => 'Не удалось оформить заказ. Позиции остались в заказе'));
    }
    out(200, array('items' => collection_rows($db, $u['id'])));

  case 'geo_data':
  case 'geo_queries':
  case 'geo_import':
  case 'geo_measurement':
    $u = need_user();
    $write = $a === 'geo_queries' || $a === 'geo_import';
    if ($write) need_post($method);
    $pid = (int)($write ? acc_v($in['project_id'], 0) : acc_v($_GET['project_id'], 0));
    $project = geo_project($db, $u['id'], $pid);
    geo_db($db);
    if ($a === 'geo_queries') geo_save_queries($db, $pid, acc_v($in['queries'], array()));
    if ($a === 'geo_import') geo_import($db, $project, acc_v($in['date'], ''), acc_v($in['rows'], array()));
    if ($a === 'geo_measurement') {
      $query = $db->prepare('SELECT rows FROM geo_measurements WHERE project_id = ? AND id = ?');
      $query->execute(array($pid, (int)acc_v($_GET['id'], 0)));
      $rows = $query->fetchColumn();
      if ($rows === false) out(404, array('error' => 'Замер не найден'));
      out(200, array('rows' => json_decode($rows, true)));
    }
    out(200, geo_data($db, $pid));

  case 'market_data':
  case 'queries_save':
  case 'competitors_save':
    $u = need_user();
    $write = $a === 'queries_save' || $a === 'competitors_save';
    if ($write) need_post($method);
    $pid = (int)($write ? acc_v($in['project_id'], 0) : acc_v($_GET['project_id'], 0));
    geo_project($db, $u['id'], $pid);
    market_db($db);
    if ($a === 'queries_save') {
      $saved = market_queries_save($db, $pid, acc_v($in['queries'], array()));
      out(200, array('queries' => $saved));
    }
    if ($a === 'competitors_save') {
      $saved = market_competitors_save($db, $pid, acc_v($in['competitors'], array()));
      out(200, array('competitors' => $saved));
    }
    out(200, array(
      'queries' => market_queries_get($db, $pid),
      'competitors' => market_competitors_get($db, $pid),
    ));

  // --- Данные кабинета: снимок от плагина NikitOS + чеклист запуска -----------------------------------
  case 'data':
    $u = need_user();
    $pid = (int)acc_v($_GET['project_id'], 0);
    $snap = null;
    $project = $pid > 0 ? geo_project($db, $u['id'], $pid) : null;
    $hasPassport = project_has_passport($u['id'], $project);
    if ($project) {
      $fp = ACC_DIR . '/snapshots/' . (int)$u['id'] . '-' . $pid . '.json';
      if (is_file($fp)) $snap = json_decode(file_get_contents($fp), true);
    }
    if (!$snap) {
      $f = ACC_DIR . '/snapshots/' . (int)$u['id'] . '.json';
      if (is_file($f)) {
        $cand = json_decode(file_get_contents($f), true);
        if (is_array($cand) && (!$project || strtolower((string)acc_v($cand['site'], '')) === $project['host'])) $snap = $cand;
      }
    }
    if (is_array($snap) && !$hasPassport) {
      unset($snap['collections'], $snap['news'], $snap['blog'], $snap['channels'], $snap['activity'], $snap['sitemap'], $snap['queries'], $snap['competitors']);
    }
    $st = $db->prepare('SELECT step_id, done FROM roadmap WHERE user_id = ? AND project_id = ?');
    $st->execute(array($u['id'], $pid));
    $roadmap = array();
    foreach ($st->fetchAll() as $r) $roadmap[$r['step_id']] = (bool)$r['done'];
    out(200, array('snapshot' => $snap, 'hasPassport' => $hasPassport, 'roadmap' => empty($roadmap) ? new stdClass() : $roadmap));

  case 'roadmap_toggle':
    need_post($method);
    $u = need_user();
    $pid = (int)acc_v($in['project_id'], 0);
    $stepId = preg_replace('/[^a-z0-9_-]/', '', (string)acc_v($in['step_id'], ''));
    $done = acc_v($in['done']) ? 1 : 0;
    if ($stepId === '') out(400, array('error' => 'Неизвестный шаг'));
    $db->prepare('INSERT INTO roadmap (user_id, project_id, step_id, done, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(user_id, project_id, step_id) DO UPDATE SET done = ?, updated_at = ?')
      ->execute(array($u['id'], $pid, $stepId, $done, date('c'), $done, date('c')));
    out(200, array('ok' => true));

  case 'blog_review':
    need_post($method);
    $u = need_user();
    $project = need_passport_project($db, $u['id'], (int)acc_v($in['project_id'], 0));
    $title = acc_clean(acc_v($in['title'], ''), 200);
    $note = acc_clean(acc_v($in['note'], ''), 500);
    $site = $project['host'];
    if ($title === '') out(400, array('error' => 'Не указана статья'));
    if ($note === '') out(400, array('error' => 'Опишите, что нужно поправить в статье'));
    acc_lead($u, 'account-blog-review', $site, 'Правка к статье: «' . $title . '». Комментарий: ' . $note);
    out(200, array('ok' => true));

  // --- Заказ идеи новой коллекции — заявка во вкладку «Заявки» ----------------------------------------
  case 'collection_idea':
    need_post($method);
    $u = need_user();
    $project = need_passport_project($db, $u['id'], (int)acc_v($in['project_id'], 0));
    $title = acc_clean(acc_v($in['title'], ''), 180);
    $note = acc_clean(acc_v($in['note'], ''), 1200);
    $pages = acc_clean(acc_v($in['pages'], ''), 60);
    $site = $project['host'];
    if ($title === '' && $note === '') out(400, array('error' => 'Опишите идею коллекции'));
    $summary = ($title !== '' ? 'Идея коллекции: «' . $title . '»' : 'Идея новой коллекции')
      . ($pages !== '' ? ' (прогноз: ' . $pages . ')' : '')
      . ($note !== '' ? '. ' . $note : '');
    $db->prepare('INSERT INTO orders (user_id, kind, note, created_at) VALUES (?, ?, ?, ?)')
      ->execute(array($u['id'], 'collections', mb_substr($summary, 0, 300), date('c')));
    acc_lead($u, 'account-collection-idea', $site, $summary);
    out(200, array('ok' => true));

  case 'semantics_request':
    need_post($method);
    $u = need_user();
    $pid = (int)acc_v($in['project_id'], 0);
    $query = acc_clean(acc_v($in['query'], ''), 300);
    $goal = acc_v($in['goal'], '') === 'article' ? 'article' : 'page';
    if ($query === '') out(400, array('error' => 'Введите запрос или тему'));
    $site = '';
    if ($pid > 0) {
      foreach (user_projects($db, $u) as $pr) { if ($pr['id'] === $pid) { $site = $pr['host']; break; } }
    }
    if ($site === '') {
      $ob = $u['onboarding'] ? json_decode($u['onboarding'], true) : array();
      $site = (string)acc_v($ob['site'], '');
    }
    $goalLabel = $goal === 'article' ? 'статья в Контент-завод' : 'страница услуги';
    acc_lead_merged($u, 'account-order', $site, 'Запрос в семантику (' . $goalLabel . '): «' . $query . '»' . ($site ? ' (' . $site . ')' : ''));
    out(200, array('ok' => true));

  case 'news_submit':
    need_post($method);
    $u = need_user();
    $project = need_passport_project($db, $u['id'], (int)acc_v($in['project_id'], 0));
    $title = acc_clean(acc_v($in['title'], ''), 200);
    $body = acc_clean(acc_v($in['body'], ''), 3500);
    if ($body === '') out(400, array('error' => 'Опишите содержание новости'));
    $text = 'Новость для публикации' . ($title !== '' ? ': «' . $title . '»' : '') . '. ' . $body;
    acc_lead($u, 'account-news-draft', $project['host'], $text);
    out(200, array('ok' => true));

  // --- Заказ настройки — все заказы клиента за 24 часа склеиваются в одну карточку --------------------
  case 'order':
    need_post($method);
    $u = need_user();
    $kinds = account_services();
    $kind = (string)acc_v($in['kind'], '');
    if (!isset($kinds[$kind])) out(400, array('error' => 'Неизвестный заказ'));
    $st = $db->prepare('SELECT COUNT(*) FROM orders WHERE user_id = ? AND kind = ? AND created_at > ?');
    $st->execute(array($u['id'], $kind, date('c', time() - 86400)));
    if ((int)$st->fetchColumn() > 0) out(200, array('ok' => true, 'repeat' => true));
    $note = acc_clean(acc_v($in['note'], ''), 300);
    $pid = (int)acc_v($in['project_id'], 0);
    $site = '';
    if ($pid > 0) {
      foreach (user_projects($db, $u) as $pr) { if ($pr['id'] === $pid) { $site = $pr['host']; break; } }
    }
    if ($site === '') {
      $ob = $u['onboarding'] ? json_decode($u['onboarding'], true) : array();
      $site = (string)acc_v($ob['site'], '');
    }
    $db->prepare('INSERT INTO orders (user_id, kind, note, created_at) VALUES (?, ?, ?, ?)')->execute(array($u['id'], $kind, $note, date('c')));
    acc_lead_merged($u, 'account-order', $site, $kinds[$kind] . ($site ? ' (' . $site . ')' : '') . ($note ? ' — ' . $note : ''));
    client_log($db, $u, 'order', 'Заявка: ' . $kinds[$kind] . ($site ? ' (' . $site . ')' : ''), 'Мы напишем вам в Telegram в течение рабочего дня.');
    out(200, array('ok' => true));

  // --- Аудиты: хранится только последний аудит проекта на режим (seo / geo), запуск раз в неделю ------
  case 'audits':
    $u = need_user();
    $pid = (int)acc_v($_GET['project_id'], 0);
    $modeParam = (string)acc_v($_GET['mode'], '');
    $modeSql = '';
    if ($modeParam === 'geo') {
      $modeSql = " AND mode = 'geo'";
    } elseif ($modeParam === 'seo') {
      $modeSql = " AND mode IN ('seo', 'site', 'full')";
    }
    if ($pid > 0) {
      $projHost = '';
      foreach (user_projects($db, $u) as $pr) { if ($pr['id'] === $pid) { $projHost = $pr['host']; break; } }
      if ($projHost !== '') {
        $st = $db->prepare('SELECT id, project_id, url, mode, score, report, summary, created_at FROM audits WHERE user_id = ? AND (project_id = ? OR (project_id = 0 AND LOWER(url) LIKE ?))' . $modeSql . ' ORDER BY id DESC LIMIT 1');
        $st->execute(array($u['id'], $pid, '%' . $projHost . '%'));
      } else {
        $st = $db->prepare('SELECT id, project_id, url, mode, score, report, summary, created_at FROM audits WHERE user_id = ? AND project_id = ?' . $modeSql . ' ORDER BY id DESC LIMIT 1');
        $st->execute(array($u['id'], $pid));
      }
    } else {
      $st = $db->prepare('SELECT id, project_id, url, mode, score, report, summary, created_at FROM audits WHERE user_id = ?' . $modeSql . ' ORDER BY id DESC LIMIT 1');
      $st->execute(array($u['id']));
    }
    $rows = array_map(function ($r) { $r['id'] = (int)$r['id']; $r['project_id'] = (int)$r['project_id']; $r['score'] = (int)$r['score']; $r['report'] = json_decode($r['report'], true); return $r; }, $st->fetchAll());
    $nextAllowedAt = null;
    if (!empty($rows[0]['created_at'])) {
      $ts = strtotime($rows[0]['created_at']);
      if ($ts && ($ts + 7 * 86400) > time()) {
        $nextAllowedAt = date('c', $ts + 7 * 86400);
      }
    }
    out(200, array('audits' => $rows, 'nextAllowedAt' => $nextAllowedAt, 'summaryEnabled' => !empty($cfg['llm']['key'])));

  case 'audit_save':
    need_post($method);
    $u = need_user();
    $pid = (int)acc_v($in['project_id'], 0);
    $projects = user_projects($db, $u);
    $proj = null;
    foreach ($projects as $pr) { if ($pr['id'] === $pid) { $proj = $pr; break; } }
    if (!$proj) out(400, array('error' => 'Сначала добавьте сайт в проекты (до 2 сайтов бесплатно)'));
    $url = $proj['url'];
    $mode = in_array(acc_v($in['mode']), array('full', 'site', 'seo', 'geo')) ? $in['mode'] : 'seo';
    $modeSql = $mode === 'geo' ? " AND mode = 'geo'" : " AND mode IN ('seo', 'site', 'full')";
    $stPrev = $db->prepare('SELECT id, score, created_at FROM audits WHERE user_id = ? AND (project_id = ? OR (project_id = 0 AND LOWER(url) LIKE ?))' . $modeSql . ' ORDER BY id DESC LIMIT 1');
    $stPrev->execute(array($u['id'], $proj['id'], '%' . $proj['host'] . '%'));
    $prev = $stPrev->fetch();
    if ($prev && !empty($prev['created_at'])) {
      $prevTs = strtotime($prev['created_at']);
      if ($prevTs && ($prevTs + 7 * 86400) > time()) {
        out(429, array('error' => 'Аудит проекта доступен раз в неделю. Следующая проверка — ' . date('d.m.Y', $prevTs + 7 * 86400)));
      }
    }
    $reportData = is_array(acc_v($in['report'])) ? $in['report'] : array();
    if ($prev && !isset($reportData['prevScore'])) {
      $reportData['prevScore'] = (int)$prev['score'];
    }
    $report = json_encode($reportData, JSON_UNESCAPED_UNICODE);
    if (strlen($report) > 60000) out(400, array('error' => 'Слишком большой отчёт'));
    $db->prepare('DELETE FROM audits WHERE user_id = ? AND (project_id = ? OR (project_id = 0 AND LOWER(url) LIKE ?))' . $modeSql)
      ->execute(array($u['id'], $proj['id'], '%' . $proj['host'] . '%'));
    $db->prepare('INSERT INTO audits (user_id, project_id, url, mode, score, report, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      ->execute(array($u['id'], $proj['id'], $url, $mode, max(0, min(100, (int)acc_v($in['score'], 0))), $report, date('c')));
    $auditId = (int)$db->lastInsertId();
    $scoreSaved = max(0, min(100, (int)acc_v($in['score'], 0)));
    client_log($db, $u, 'audit', ($mode === 'geo' ? 'GEO-аудит ' : 'Аудит ') . $proj['host'] . ': ' . $scoreSaved . ' из 100', '', array('score' => $scoreSaved, 'mode' => $mode, 'audit_id' => $auditId));
    out(200, array('id' => $auditId));

  case 'audit_summary':
    // Краткий вывод нейросетью: один раз на аудит, не больше 5 в сутки на человека. Нет ключа — кабинет показывает
    // «Исправьте в первую очередь» по правилам, без нейросети.
    need_post($method);
    $u = need_user();
    $llm = acc_v($cfg['llm'], array());
    if (empty($llm['key'])) out(503, array('error' => 'Краткий вывод пока не подключён'));
    $st = $db->prepare('SELECT * FROM audits WHERE id = ? AND user_id = ?');
    $st->execute(array((int)acc_v($in['id'], 0), $u['id']));
    $row = $st->fetch();
    if (!$row) out(404, array('error' => 'Аудит не найден'));
    if ($row['summary']) out(200, array('summary' => $row['summary']));
    if (acc_quota($u['id'], 'summary:' . date('Y-m-d'), 5) <= 0) out(429, array('error' => 'Лимит кратких выводов на сегодня исчерпан'));
    $ob = $u['onboarding'] ? json_decode($u['onboarding'], true) : array();
    $prompt = "Ты SEO- и GEO-консультант. Ниже результат автоматической проверки сайта {$row['url']} (оценка {$row['score']} из 100)."
      . (!empty($ob['target']) ? " Цель продвижения владельца: {$ob['target']}." : '')
      . " Напиши для владельца сайта вывод на русском: 1 предложение — общее состояние; затем 3 пункта «что сделать в первую очередь» с пользой для цели;"
      . " без воды, без markdown-заголовков, до 90 слов. Не придумывай факты, которых нет в данных.\n\n" . $row['report'];
    $ch = curl_init(rtrim($llm['url'], '/') . '/chat/completions');
    curl_setopt_array($ch, array(CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 40,
      CURLOPT_HTTPHEADER => array('Content-Type: application/json', 'Authorization: ' . acc_v($llm['auth'], 'Bearer') . ' ' . $llm['key']),
      CURLOPT_POSTFIELDS => json_encode(array('model' => $llm['model'], 'temperature' => 0.3, 'max_tokens' => 400,
        'messages' => array(array('role' => 'user', 'content' => $prompt))), JSON_UNESCAPED_UNICODE)));
    $res = json_decode((string)curl_exec($ch), true);
    $text = trim((string)acc_v($res['choices'][0]['message']['content'], ''));
    if ($text === '') out(502, array('error' => 'Нейросеть не ответила, попробуйте позже'));
    acc_quota($u['id'], 'summary:' . date('Y-m-d'), 5, true);
    $db->prepare('UPDATE audits SET summary = ? WHERE id = ?')->execute(array($text, $row['id']));
    out(200, array('summary' => $text));

  // --- Отчёты (проектные и сводный мастер-отчёт) ------------------------------------------------------
  case 'reports':
    $u = need_user();
    $pid = (int)acc_v($_GET['project_id'], 0);
    $project = $pid > 0 ? geo_project($db, $u['id'], $pid) : null;
    $isAdmin = reports_is_master_admin($u, $cfg);
    $projectReports = $project ? reports_list_project($project['host']) : array();
    $masterReports = $isAdmin ? reports_list_master() : array();
    out(200, array(
      'reports' => $projectReports,
      'masterReports' => $masterReports,
      'isMasterAdmin' => $isAdmin,
    ));

  case 'report_generate':
    need_post($method);
    $u = need_user();
    $scope = acc_v($in['scope'], 'project') === 'master' ? 'master' : 'project';
    $isAdmin = reports_is_master_admin($u, $cfg);
    if ($scope === 'master') {
      if (!$isAdmin) out(403, array('error' => 'Мастер-отчёт доступен только администратору'));
      $report = reports_generate_master($db, $u);
      out(200, array(
        'report' => $report,
        'masterReports' => reports_list_master(),
      ));
    }
    $pid = (int)acc_v($in['project_id'], 0);
    $project = geo_project($db, $u['id'], $pid);
    $report = reports_generate_project($u, $project);
    if (!$report) out(400, array('error' => 'Не удалось сформировать отчёт для проекта'));
    out(200, array(
      'report' => $report,
      'reports' => reports_list_project($project['host']),
    ));

  default:
    out(404, array('error' => 'Неизвестное действие'));
}
