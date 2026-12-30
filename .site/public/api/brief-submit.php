<?php
require_once __DIR__ . '/lead-source.php';
@ini_set('display_errors', '0');
// Публичная отправка брифа гостем с nikalimp.ru/brief/ (22.12.2026).
// Пишет бриф в общую базу account.sqlite, журнал заявок leads.jsonl и карточку клиента,
// затем возвращает ссылку активации в @nikalimpbot (?start=brief_<token>).
require_once __DIR__ . '/account-lib.php';
require_once __DIR__ . '/clients.php';
require_once __DIR__ . '/brief.php';
require_once __DIR__ . '/studio-notify.php';

header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');

function brief_out($code, $data) {
  header('Content-Type: application/json; charset=utf-8');
  http_response_code($code);
  echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  exit;
}

if (acc_v($_SERVER['REQUEST_METHOD'], 'GET') !== 'POST') brief_out(405, array('error' => 'Только POST'));
$origin = (string)acc_v($_SERVER['HTTP_ORIGIN'], '');
if ($origin && !preg_match('~^https?://(www\.)?nikalimp\.ru$|^http://localhost(:\d+)?$~', $origin)) brief_out(403, array('error' => 'Запрещено'));
if (!class_exists('PDO') || !in_array('sqlite', PDO::getAvailableDrivers())) brief_out(503, array('error' => 'Сервис временно недоступен'));

$in = json_decode(file_get_contents('php://input'), true);
if (!is_array($in)) brief_out(400, array('error' => 'Неверный запрос'));
if (empty($in['consent'])) brief_out(400, array('error' => 'Подтвердите согласие на обработку персональных данных'));

list($d, $err) = brief_clean($in);
if ($err) brief_out(400, array('error' => $err));
if (!preg_match('/^[A-Za-z0-9_]{5,32}$/', $d['telegram'])) brief_out(400, array('error' => 'Укажите ник в Telegram, например @nikalimp'));

$db = acc_db();
brief_db($db);
if (!client_rate($db, 'brief', 5)) brief_out(429, array('error' => 'Слишком много отправок. Попробуйте через час.'));

$c = client_from_cookie($db, true, 'brief');
$db->prepare('UPDATE clients SET name = COALESCE(NULLIF(?, \'\'), name), contact = COALESCE(NULLIF(?, \'\'), contact), site = COALESCE(NULLIF(?, \'\'), site), updated_at = ? WHERE id = ?')
  ->execute(array($d['name'], '@' . $d['telegram'], $d['current'], date('c'), $c['id']));

$token = bin2hex(random_bytes(12));
$db->prepare('INSERT INTO briefs (token, client_id, data, tg_username, created_at) VALUES (?, ?, ?, ?, ?)')
  ->execute(array($token, $c['id'], json_encode($d, JSON_UNESCAPED_UNICODE), $d['telegram'], time()));

brief_lead($d, lead_source($in));
client_event($db, $c['id'], 'brief', 'Бриф на сайт: ' . $d['type'], brief_task($d), $d);
studio_notify_brief($d, null, lead_source($in));

$cfg = acc_cfg();
$bot = acc_v($cfg['bot_username'], 'nikalimpbot');
brief_out(200, array('ok' => true, 'activated' => false, 'link' => 'https://t.me/' . $bot . '?start=brief_' . $token));
