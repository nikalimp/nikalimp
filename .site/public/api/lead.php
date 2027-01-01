<?php
require_once __DIR__ . '/lead-source.php';
require_once __DIR__ . '/verified-events.php';
@ini_set('display_errors', '0');
// Заявки с формы LeadForm (src/components/lead-form.tsx), 18.11.2026.
// 1) копия каждой заявки — в /var/www/u3672757/data/leads/leads.jsonl (вне папки сайта: rsync --delete её не трогает);
// 2) письмо на почту из $MAIL_TO.
// JSON-запрос (fetch) → JSON-ответ; обычный POST без JavaScript → редирект обратно на страницу с ?lead=sent.

$MAIL_TO = 'contact@nikalimp.ru';
define('PER_HOUR', 5);

function v(&$x, $d = '') { return isset($x) ? $x : $d; }
$isJson = stripos(v($_SERVER['CONTENT_TYPE']), 'application/json') !== false;

function finish($code, $data, $isJson) {
  if ($isJson) {
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Robots-Tag: noindex');
    http_response_code($code);
    echo json_encode($data, defined('JSON_UNESCAPED_UNICODE') ? JSON_UNESCAPED_UNICODE : 0);
    exit;
  }
  if (!empty($GLOBALS['isIdea'])) {
    header('Location: /backlog/#idea-' . (isset($data['ok']) ? 'sent' : 'error'), true, 303);
    exit;
  }
  $back = v($_SERVER['HTTP_REFERER'], '/');
  if (!preg_match('~^https://(www\.)?nikalimp\.ru/~', $back)) $back = 'https://nikalimp.ru/';
  $back = preg_replace('~[?#].*$~', '', $back) . (isset($data['ok']) ? '?lead=sent' : '?lead=error') . '#lead';
  header('Location: ' . $back, true, 303);
  exit;
}

if (v($_SERVER['REQUEST_METHOD']) !== 'POST') finish(405, array('error' => 'Метод не поддерживается'), true);
$origin = v($_SERVER['HTTP_ORIGIN']);
if ($origin && !preg_match('~^https?://(www\.)?nikalimp\.ru$|^http://localhost(:\d+)?$~', $origin)) finish(403, array('error' => 'Запрещено'), $isJson);

$in = $isJson ? json_decode(file_get_contents('php://input'), true) : $_POST;
if (!is_array($in)) finish(400, array('error' => 'Пустая заявка'), $isJson);
$isIdea = v($in['offer']) === 'backlog-idea';

function clean($s, $max) {
  $s = trim(preg_replace('/\s+/u', ' ', strip_tags((string)$s)));
  return function_exists('mb_substr') ? mb_substr($s, 0, $max, 'UTF-8') : substr($s, 0, $max);
}
$lead = lead_source($in) + array(
  'time'    => date('c'),
  'name'    => clean(v($in['name']), 80),
  'contact' => clean(v($in['contact']), 120),
  'site'    => clean(v($in['site']), 200),
  'task'    => clean(v($in['task']), 500),
  'offer'   => preg_replace('/[^a-z0-9_-]/', '', strtolower((string)v($in['offer']))),
  'page'    => clean(v($in['page'], parse_url(v($_SERVER['HTTP_REFERER']), PHP_URL_PATH)), 300),
  'ip'      => v($_SERVER['HTTP_X_REAL_IP'], v($_SERVER['REMOTE_ADDR'])),
);

// Бот заполнил скрытое поле — отвечаем «успешно», но заявку не сохраняем
if (trim((string)v($in['company'])) !== '') finish(200, array('ok' => true), $isJson);
if ($isIdea) {
  $idea = v($in['task']);
  $contact = v($in['contact']);
  if (!is_string($idea) || !is_string($contact)) finish(400, array('error' => 'Проверьте поля формы'), $isJson);
  $idea = trim(str_replace(array("\r\n", "\r"), "\n", strip_tags($idea)));
  $length = function_exists('mb_strlen') ? mb_strlen($idea, 'UTF-8') : preg_match_all('/./us', $idea, $chars);
  if (!$length || !preg_match('/\S/u', $idea)) finish(400, array('error' => 'Опишите вашу идею'), $isJson);
  if ($length > 2000) finish(400, array('error' => 'Сократите идею до 2 000 символов'), $isJson);
  $contact = preg_replace('~^https?://t\.me/~i', '', trim($contact));
  $contact = ltrim($contact, '@');
  if ($contact !== '' && !preg_match('/^[a-zA-Z0-9_]{1,32}$/D', $contact)) finish(400, array('error' => 'Укажите имя пользователя в Telegram, например @username'), $isJson);
  $lead['name'] = 'Идея для бэклога';
  $lead['contact'] = $contact === '' ? '' : '@' . $contact;
  $lead['site'] = '';
  $lead['task'] = $idea;
  $lead['page'] = '/backlog/';
} elseif ($lead['name'] === '' || $lead['contact'] === '') {
  finish(400, array('error' => 'Укажите имя и контакт'), $isJson);
}
if ((!$isIdea || $lead['contact'] !== '') && v($in['consent']) !== 'yes' && v($in['consent']) !== true) {
  finish(400, array('error' => 'Нужно согласие на обработку данных'), $isJson);
}

$DIR = dirname(dirname(dirname(__DIR__))) . '/leads';
@mkdir($DIR, 0700, true);

// Не больше PER_HOUR заявок с одного IP за час
$limFile = $DIR . '/limits.json';
$lock = @fopen($limFile, 'c+');
if (!$lock || !flock($lock, LOCK_EX)) finish(500, array('error' => 'Не получилось сохранить заявку'), $isJson);
$lim = json_decode(stream_get_contents($lock), true);
if (!is_array($lim)) $lim = array();
$now = time();
foreach ($lim as $k => $ts) { $lim[$k] = array_values(array_filter((array)$ts, function ($t) use ($now) { return $t > $now - 3600; })); if (!$lim[$k]) unset($lim[$k]); }
$key = md5($lead['ip']);
if (isset($lim[$key]) && count($lim[$key]) >= PER_HOUR) finish(429, array('error' => 'Слишком много заявок подряд'), $isJson);
$lim[$key][] = $now;
rewind($lock);
$encoded = json_encode($lim);
if (fwrite($lock, $encoded) !== strlen($encoded) || !ftruncate($lock, strlen($encoded))) {
  finish(500, array('error' => 'Не получилось сохранить заявку'), $isJson);
}
fclose($lock);

$line = json_encode($lead, JSON_UNESCAPED_UNICODE);
$saved = $line !== false && @file_put_contents($DIR . '/leads.jsonl', $line . "\n", FILE_APPEND | LOCK_EX) === strlen($line) + 1;

$text = "Заявка с nikalimp.ru\n"
  . "Оффер: {$lead['offer']}\nСтраница: https://nikalimp.ru{$lead['page']}\n\n"
  . "Имя: {$lead['name']}\nКонтакт: {$lead['contact']}\n"
  . ($lead['site'] !== '' ? "Сайт: {$lead['site']}\n" : '')
  . ($lead['task'] !== '' ? "Задача: {$lead['task']}\n" : '');

$subject = '=?UTF-8?B?' . base64_encode('Заявка с сайта: ' . $lead['name']) . '?=';
$mailed = @mail($MAIL_TO, $subject, $text, "From: nikalimp.ru <noreply@nikalimp.ru>\r\nContent-Type: text/plain; charset=utf-8\r\n");

if (!$saved && !$isIdea && !ve_excluded($in)) ve_failure();
$delivery = is_string($in['delivery'] ?? null) && preg_match('/^[a-f0-9-]{36}$/D', $in['delivery']) ? $in['delivery'] : null;
$confirmed = $saved && !$isIdea && ve_record('form_confirmed', $delivery, null, $in, $lead);

// Карточка клиента (clients.php): пользователь кабинета или посетитель с cookie. Ошибка карточки заявку не ломает.
if ($saved || $mailed) {
  try {
    require_once __DIR__ . '/account-lib.php';
    require_once __DIR__ . '/clients.php';
    $cdb = acc_db();
    $me = acc_user();
    $card = $me ? client_for_user($cdb, $me) : client_from_cookie($cdb, true, 'lead');
    if (!$me) {
      $cdb->prepare('UPDATE clients SET name = COALESCE(name, ?), contact = COALESCE(contact, ?), site = COALESCE(site, ?) WHERE id = ?')
        ->execute(array($lead['name'], $lead['contact'], $lead['site'] !== '' ? $lead['site'] : null, $card['id']));
    }
    client_event($cdb, $card['id'], 'lead', 'Заявка с сайта: ' . $lead['offer'], $lead['task'], array('page' => $lead['page'], 'site' => $lead['site']));
    studio_notify_lead($lead);
  } catch (Throwable $e) {
    // карточка вторична
  }
}

if (!$saved && !$mailed) finish(500, array('error' => 'Не получилось сохранить заявку'), $isJson);
finish(200, array('ok' => true, 'confirmed' => $confirmed), $isJson);
