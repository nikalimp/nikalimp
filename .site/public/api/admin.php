<?php
@ini_set('display_errors', '0');
// API Студии — рабочее место команды в кабинете /cabinet/#studio (17.12.2026). Устройство — .site/specs/studio.md.
// Здесь только HTTP: заголовки, Origin, тип тела, сессия и простой. Права и действия — admin-lib.php.
// Роль — только из data/account/roles.json (пишет плагин NikitOS по SSH). Способа выдать роль через API нет.
require __DIR__ . '/account-lib.php';
require __DIR__ . '/admin-lib.php';

header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');
header('X-Content-Type-Options: nosniff');

function studio_out($code, $data) {
  header('Content-Type: application/json; charset=utf-8');
  http_response_code($code);
  echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  exit;
}

if (!class_exists('PDO') || !in_array('sqlite', PDO::getAvailableDrivers())) studio_out(503, array('error' => 'Студия временно недоступна'));

$method = (string)acc_v($_SERVER['REQUEST_METHOD'], 'GET');
$a = preg_replace('/[^a-z_]/', '', (string)acc_v($_GET['a'], ''));
$guard = studio_request_guard($method, (string)acc_v($_SERVER['HTTP_ORIGIN'], ''), (string)acc_v($_SERVER['CONTENT_TYPE'], ''));
if ($guard) studio_out($guard[0], array('error' => $guard[1]));

$in = array();
if ($method === 'POST') {
  $raw = file_get_contents('php://input');
  $limit = $a === 'call_save' ? 262144 : 65536;
  if (strlen($raw) > $limit) studio_out(413, array('error' => 'Слишком большой запрос'));
  $in = json_decode($raw, true);
  if (!is_array($in)) studio_out(400, array('error' => 'Неверный JSON'));
} else {
  // Только строки: q[]=… и другие массивы в адресе отбрасываем.
  $in = array_filter($_GET, function ($v) { return is_string($v) && strlen($v) <= 200; });
  unset($in['a']);
}

$db = acc_db();
studio_db($db);

// Сессия кабинета: та же cookie nk_sess. Простой и предел — свои для Студии.
$u = null;
$tok = acc_v($_COOKIE[ACC_COOKIE], '');
if (is_string($tok) && preg_match('/^[a-f0-9]{64}$/', $tok)) {
  $hash = hash('sha256', $tok);
  $st = $db->prepare('SELECT u.*, s.expires_at AS session_expires FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.hash = ? AND s.expires_at > ?');
  $st->execute(array($hash, time()));
  $u = $st->fetch();
  if ($u && studio_is_staff($u)) {
    $loginAt = (int)$u['session_expires'] - ACC_SESSION_DAYS * 86400;
    if (!studio_session_ok($db, $hash, $loginAt)) studio_out(401, array('error' => 'Сессия Студии истекла. Войдите заново через бота', 'expired' => true));
  }
}

// IP для журнала — от веб-сервера, не из заголовка клиента.
$ip = (string)acc_v($_SERVER['REMOTE_ADDR'], '');
list($code, $data) = studio_handle($db, $u ? $u : null, $method, $a, $in, $ip);
studio_out($code, $data);
