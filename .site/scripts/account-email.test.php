<?php
// Сквозной тест через account.php. PHP mail() пишет письма в изолированный файл.
$tmp = sys_get_temp_dir() . '/account-email-test-' . bin2hex(random_bytes(8));
mkdir($tmp, 0700);
define('ACC_DIR', $tmp . '/account');
define('LEADS_DIR', $tmp . '/leads');
require __DIR__ . '/../public/api/account-lib.php';

function expect($condition, $message) {
  if (!$condition) throw new RuntimeException($message);
}

function email_request($action, $expected, $data = null, $cookie = '', $headers = array()) {
  global $base;
  $options = array(
    'method' => $data === null ? 'GET' : 'POST',
    'header' => array_merge(array('Origin: ' . $base, 'Content-Type: application/json', 'Cookie: ' . $cookie), $headers),
    'ignore_errors' => true,
    'timeout' => 5,
  );
  if ($data !== null) $options['content'] = json_encode($data);
  $body = file_get_contents($base . '/api/account.php?a=' . $action, false, stream_context_create(array('http' => $options)));
  $responseHeaders = function_exists('http_get_last_response_headers') ? http_get_last_response_headers() : $http_response_header;
  expect((int)explode(' ', $responseHeaders[0])[1] === $expected, "$action: ожидали HTTP $expected, получили $body");
  $session = '';
  foreach ($responseHeaders as $header) {
    if (preg_match('/^Set-Cookie: (nk_sess=[a-f0-9]{64});/i', $header, $match)) $session = $match[1];
  }
  return array(json_decode($body, true), $session);
}

function request_test_code($email, $cookie = '') {
  global $spool;
  file_put_contents($spool, '');
  list($reply) = email_request('email_start', 200, array('email' => $email, 'link' => $cookie !== '', 'consent' => true), $cookie);
  $mail = file_get_contents($spool);
  $domainAt = strrpos($email, '@');
  $recipient = substr($email, 0, $domainAt) . strtolower(substr($email, $domainAt));
  expect(stripos($mail, "To: $recipient") !== false && preg_match('/nikalimp\.ru: (\d{6})/', $mail, $digits), 'Письмо содержит адрес получателя и шестизначный код');
  expect(!isset($reply['code']), 'API не возвращает код');
  return array('token' => $reply['token'], 'code' => $digits[1], 'consent' => true, 'link' => $cookie !== '');
}

$server = null;
try {
  $db = acc_db();
  $db->prepare('INSERT INTO users (tg_id, email, created_at) VALUES (?, ?, ?)')->execute(array('12345678', 'legacy@example.test', date('c')));
  $legacy = (int)$db->lastInsertId();
  $db->prepare('INSERT INTO projects (user_id, url, host, created_at) VALUES (?, ?, ?, ?)')->execute(array($legacy, 'https://example.test/', 'example.test', date('c')));
  $secret = bin2hex(random_bytes(24));
  file_put_contents(ACC_DIR . '/config.php', '<?php return ' . var_export(array('bot_secret' => $secret), true) . ';');
  $prepend = $tmp . '/prepend.php';
  file_put_contents($prepend, '<?php define("ACC_DIR", ' . var_export(ACC_DIR, true) . '); define("LEADS_DIR", ' . var_export(LEADS_DIR, true) . ');');
  $spool = $tmp . '/mail';
  $sendmail = $tmp . '/sendmail';
  file_put_contents($sendmail, "#!/bin/sh\ncat >> " . escapeshellarg($spool) . "\n");
  chmod($sendmail, 0700);
  $socket = stream_socket_server('tcp://127.0.0.1:0');
  $port = (int)substr(strrchr(stream_socket_get_name($socket, false), ':'), 1);
  fclose($socket);
  $base = "http://localhost:$port";
  $server = proc_open(array(PHP_BINARY, '-d', "auto_prepend_file=$prepend", '-d', "sendmail_path=$sendmail",
    '-S', "127.0.0.1:$port", '-t', __DIR__ . '/../public'), array(0 => array('pipe', 'r'), 1 => array('file', $tmp . '/server.log', 'a'), 2 => array('file', $tmp . '/server.log', 'a')), $pipes);
  for ($i = 0; $i < 50; $i++) {
    $probe = @fsockopen('127.0.0.1', $port, $errno, $errstr, 0.1);
    if ($probe) { fclose($probe); break; }
    usleep(20000);
  }
  expect($i < 50, 'Локальный PHP-сервер запущен');

  email_request('email_start', 400, array('email' => 'test@example.test'));
  email_request('email_start', 401, array('email' => 'test@example.test', 'link' => true));
  email_request('email_start', 400, array('email' => "test@example.test\r\nBcc: other@example.test", 'consent' => true));
  $newCode = request_test_code('Name@EXAMPLE.TEST');
  email_request('email_start', 429, array('email' => 'Name@example.test', 'consent' => true));
  list($new, $newSession) = email_request('email_verify', 200, $newCode);
  expect($new['user']['id'] !== $legacy && !$new['user']['hasTelegram'] && $new['user']['loginEmail'] === 'Name@example.test', 'Почта создаёт кабинет без Telegram');
  expect($newSession !== '', 'API выдаёт cookie сессии');
  email_request('email_verify', 400, $newCode);
  list($current) = email_request('me', 200, null, $newSession);
  expect($current['user']['id'] === $new['user']['id'] && !$current['studio'] && !$current['isMasterAdmin'], 'Почтовая сессия открывает клиентский кабинет');

  list($tg) = email_request('login_start', 200, array());
  list($confirmed) = email_request('tg_confirm', 200, array('token' => $tg['token'], 'tg_id' => '12345678'), '', array('X-Bot-Secret: ' . $secret));
  expect(isset($confirmed['link']), 'Бот возвращает кнопку для обычного входа');
  list($tgUser, $tgSession) = email_request('login_verify', 200, array('token' => $tg['token'], 'code' => $confirmed['code'], 'consent' => true));
  expect($tgUser['user']['id'] === $legacy && $tgUser['user']['loginEmail'] === null && $tgUser['user']['hasTelegram'], 'Контактная почта не становится способом входа автоматически');
  $staleSession = bin2hex(random_bytes(32));
  $db->prepare('INSERT INTO sessions (hash, user_id, expires_at) VALUES (?, ?, ?)')
    ->execute(array(hash('sha256', $staleSession), $legacy, time() + ACC_SESSION_DAYS * 86400 - 901));
  email_request('email_start', 403, array('email' => 'legacy@example.test', 'link' => true), 'nk_sess=' . $staleSession);
  email_request('email_verify', 409, request_test_code('Name@example.test', $tgSession), $tgSession);
  $linkCode = request_test_code('legacy@example.test', $tgSession);
  email_request('email_verify', 400, $linkCode, $newSession);
  email_request('email_verify', 400, array_merge($linkCode, array('link' => false)));
  email_request('email_verify', 200, $linkCode, $tgSession);
  email_request('email_verify', 400, $linkCode, $tgSession);
  list($existing, $existingSession) = email_request('email_verify', 200, request_test_code('legacy@EXAMPLE.TEST'));
  list($inCabinet) = email_request('me', 200, null, $existingSession);
  expect($existing['user']['id'] === $legacy && $inCabinet['projects'][0]['host'] === 'example.test', 'Почта открывает существующий аккаунт и его проекты');

  email_request('telegram_link_start', 401, array());
  email_request('telegram_link_start', 409, array(), $tgSession);
  list($conflict) = email_request('telegram_link_start', 200, array(), $newSession);
  list($conflictCode) = email_request('tg_confirm', 200, array('token' => $conflict['token'], 'tg_id' => '12345678'), '', array('X-Bot-Secret: ' . $secret));
  email_request('telegram_link_verify', 409, array('token' => $conflict['token'], 'code' => $conflictCode['code']), $newSession);

  $db->prepare('INSERT INTO projects (user_id, url, host, created_at) VALUES (?, ?, ?, ?)')->execute(array($new['user']['id'], 'https://linked.example.test/', 'linked.example.test', date('c')));
  list($link) = email_request('telegram_link_start', 200, array(), $newSession);
  list($telegram) = email_request('tg_confirm', 200, array('token' => $link['token'], 'tg_id' => '87654321', 'username' => 'verified_test'), '', array('X-Bot-Secret: ' . $secret));
  expect(!isset($telegram['link']), 'Бот присылает только код для привязки');
  $verify = array('token' => $link['token'], 'code' => $telegram['code']);
  email_request('login_verify', 400, $verify + array('consent' => true));
  email_request('telegram_link_verify', 400, $verify, $tgSession);
  list($linked) = email_request('telegram_link_verify', 200, $verify, $newSession);
  expect($linked['user']['id'] === $new['user']['id'] && $linked['user']['tgUsername'] === 'verified_test' && $linked['user']['loginEmail'] === 'Name@example.test', 'Telegram привязан к существующему кабинету по почте');
  email_request('telegram_link_verify', 400, $verify, $newSession);
  list($start) = email_request('login_start', 200, array());
  list($code) = email_request('tg_confirm', 200, array('token' => $start['token'], 'tg_id' => '87654321', 'username' => 'verified_test'), '', array('X-Bot-Secret: ' . $secret));
  list($fromTelegram, $linkedSession) = email_request('login_verify', 200, array('token' => $start['token'], 'code' => $code['code'], 'consent' => true));
  list($linkedCabinet) = email_request('me', 200, null, $linkedSession);
  expect($fromTelegram['user']['id'] === $new['user']['id'] && $linkedCabinet['projects'][0]['host'] === 'linked.example.test', 'Telegram открывает кабинет, созданный по почте, и его проекты');

  $limited = request_test_code('limits@example.test');
  $wrongCode = $limited['code'] === '100000' ? '100001' : '100000';
  for ($i = 0; $i < 5; $i++) email_request('email_verify', 400, array_merge($limited, array('code' => $wrongCode)));
  email_request('email_verify', 429, $limited);
  $expired = request_test_code('expired@example.test');
  $db->prepare('UPDATE email_codes SET created_at = ? WHERE token_hash = ?')->execute(array(time() - 601, hash('sha256', $expired['token'])));
  email_request('email_verify', 400, $expired);
  expect((int)$db->query('SELECT COUNT(*) FROM users')->fetchColumn() === 2, 'Запрос, неверный и просроченный код не создают кабинет');
  echo "Вход по почте и через Telegram: OK\n";
} finally {
  if (is_resource($server)) { proc_terminate($server); proc_close($server); }
  foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($tmp, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST) as $file) {
    $file->isDir() ? rmdir($file->getPathname()) : unlink($file->getPathname());
  }
  rmdir($tmp);
}
