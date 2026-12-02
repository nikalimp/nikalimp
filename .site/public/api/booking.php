<?php
@ini_set('display_errors', '0');
// API записи на онлайн-консультацию (pop-up календарь в стиле Notion Calendar).
// Хранит слоты в SQLite (account.sqlite), умеет читать занятость из Google Calendar iCal (booking_ics_url в config.php)
// и отправляет каждую запись в leads.jsonl (вкладка «Заявки» NikitOS) + Telegram.
require __DIR__ . '/account-lib.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');

function bk_out($code, $data) {
  http_response_code($code);
  echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  exit;
}

if (!class_exists('PDO') || !in_array('sqlite', PDO::getAvailableDrivers())) {
  bk_out(503, array('error' => 'Календарь временно недоступен'));
}

$origin = acc_v($_SERVER['HTTP_ORIGIN'], '');
if ($origin && !preg_match('~^https?://(www\.)?nikalimp\.ru$|^http://localhost(:\d+)?$~', $origin)) {
  bk_out(403, array('error' => 'Запрещено'));
}

$db = acc_db();
$db->exec('CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  slot TEXT NOT NULL,
  name TEXT NOT NULL,
  contact TEXT NOT NULL,
  topic TEXT,
  ip TEXT,
  created_at TEXT NOT NULL,
  UNIQUE(date, slot)
)');

$a = preg_replace('/[^a-z_]/', '', (string)acc_v($_GET['a'], 'slots'));
$method = acc_v($_SERVER['REQUEST_METHOD'], 'GET');
$cfg = acc_cfg();
$tz = new DateTimeZone('Europe/Moscow');
$defaultSlots = array('10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00', '18:00');

/** Читаем занятые интервалы [startTs, endTs] из Google Calendar iCal (кэш 5 минут). */
function gcal_busy_ranges($cfg) {
  $url = (string)acc_v($cfg['booking_ics_url'], '');
  if ($url === '' || !function_exists('curl_init')) return array();
  $cache = ACC_DIR . '/gcal-cache.ics';
  $ics = '';
  if (is_file($cache) && filemtime($cache) > time() - 300) {
    $ics = (string)file_get_contents($cache);
  } else {
    $ch = curl_init($url);
    curl_setopt_array($ch, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8, CURLOPT_FOLLOWLOCATION => true));
    $body = curl_exec($ch);
    $http = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    if ($http === 200 && is_string($body) && strpos($body, 'BEGIN:VCALENDAR') !== false) {
      $ics = $body;
      @file_put_contents($cache, $ics);
    } elseif (is_file($cache)) {
      $ics = (string)file_get_contents($cache);
    }
  }
  if ($ics === '') return array();
  $ics = preg_replace("/\r\n[ \t]/", '', $ics);
  $ranges = array();
  if (preg_match_all('/BEGIN:VEVENT(.*?)END:VEVENT/s', $ics, $events)) {
    foreach ($events[1] as $ev) {
      if (preg_match('/STATUS:CANCELLED/i', $ev)) continue;
      if (!preg_match('/DTSTART(?:;[^:]+)?:(\d{8}(?:T\d{6}Z?)?)/', $ev, $ms)) continue;
      preg_match('/DTEND(?:;[^:]+)?:(\d{8}(?:T\d{6}Z?)?)/', $ev, $me);
      $s = strtotime($ms[1]);
      $e = !empty($me[1]) ? strtotime($me[1]) : ($s + 3600);
      if ($s && $e) $ranges[] = array($s, $e);
    }
  }
  return $ranges;
}

function is_busy_in_gcal($date, $slot, $tz, $ranges) {
  if (empty($ranges)) return false;
  $dt = DateTime::createFromFormat('Y-m-d H:i', $date . ' ' . $slot, $tz);
  if (!$dt) return false;
  $start = $dt->getTimestamp();
  $end = $start + 1800; // 30 мин
  foreach ($ranges as $r) {
    if ($start < $r[1] && $end > $r[0]) return true;
  }
  return false;
}

if ($a === 'slots') {
  $daysCount = max(7, min(21, (int)acc_v($_GET['days'], 14)));
  $now = new DateTime('now', $tz);
  $minTs = $now->getTimestamp() + 2 * 3600; // не раньше чем через 2 часа
  $startDate = $now->format('Y-m-d');
  $st = $db->prepare('SELECT date, slot FROM bookings WHERE date >= ?');
  $st->execute(array($startDate));
  $booked = array();
  foreach ($st->fetchAll() as $r) $booked[$r['date'] . '|' . $r['slot']] = true;

  $gcal = gcal_busy_ranges($cfg);
  $days = array();
  $cur = clone $now;
  $scanned = 0;
  while (count($days) < $daysCount && $scanned < 35) {
    $scanned++;
    $dow = (int)$cur->format('N'); // 1=Пн .. 7=Вс
    if ($dow <= 5) {
      $dStr = $cur->format('Y-m-d');
      $free = array();
      foreach ($defaultSlots as $slot) {
        $dt = DateTime::createFromFormat('Y-m-d H:i', $dStr . ' ' . $slot, $tz);
        if (!$dt || $dt->getTimestamp() < $minTs) continue;
        if (isset($booked[$dStr . '|' . $slot])) continue;
        if (is_busy_in_gcal($dStr, $slot, $tz, $gcal)) continue;
        $free[] = $slot;
      }
      if (!empty($free)) {
        $days[] = array('date' => $dStr, 'dow' => $dow, 'slots' => $free);
      }
    }
    $cur->modify('+1 day');
  }
  bk_out(200, array('ok' => true, 'tz' => 'МСК (UTC+3)', 'days' => $days));
}

if ($a === 'book') {
  if ($method !== 'POST') bk_out(405, array('error' => 'Метод не поддерживается'));
  $in = json_decode(file_get_contents('php://input'), true);
  if (!is_array($in)) $in = array();
  if (acc_v($in['consent']) !== true) bk_out(400, array('error' => 'Нужно согласие на обработку персональных данных'));

  $date = (string)acc_v($in['date'], '');
  $slot = (string)acc_v($in['slot'], '');
  $name = acc_clean(acc_v($in['name'], ''), 80);
  $contact = acc_clean(acc_v($in['contact'], ''), 120);
  $topic = acc_clean(acc_v($in['topic'], ''), 300);
  $ip = acc_v($_SERVER['HTTP_X_REAL_IP'], acc_v($_SERVER['REMOTE_ADDR'], ''));

  if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) || !in_array($slot, $defaultSlots)) {
    bk_out(400, array('error' => 'Выберите корректную дату и время'));
  }
  if ($name === '' || $contact === '') {
    bk_out(400, array('error' => 'Укажите имя и контакт (Telegram или телефон)'));
  }

  $st = $db->prepare('SELECT COUNT(*) FROM bookings WHERE ip = ? AND created_at > ?');
  $st->execute(array($ip, date('c', time() - 3600)));
  if ((int)$st->fetchColumn() >= 5) bk_out(429, array('error' => 'Слишком много записей за час'));

  $gcal = gcal_busy_ranges($cfg);
  if (is_busy_in_gcal($date, $slot, $tz, $gcal)) {
    bk_out(409, array('error' => 'Это время уже занято в календаре — выберите другой слот'));
  }

  try {
    $db->prepare('INSERT INTO bookings (date, slot, name, contact, topic, ip, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      ->execute(array($date, $slot, $name, $contact, $topic, $ip, date('c')));
  } catch (Exception $e) {
    bk_out(409, array('error' => 'Это время только что заняли — выберите другой слот'));
  }

  // Записываем в общий leads.jsonl (вкладка «Заявки» NikitOS) и шлём в Telegram
  $task = "Онлайн-консультация: {$date} в {$slot} МСК" . ($topic !== '' ? ". Задача: {$topic}" : '');
  $lead = array(
    'time' => date('c'), 'name' => $name, 'contact' => $contact, 'site' => '',
    'task' => acc_clean($task, 500), 'offer' => 'consultation', 'page' => '/', 'ip' => $ip,
  );
  @mkdir(LEADS_DIR, 0700, true);
  @file_put_contents(LEADS_DIR . '/leads.jsonl', json_encode($lead, JSON_UNESCAPED_UNICODE) . "\n", FILE_APPEND | LOCK_EX);

  $text = "Новая запись на консультацию (nikalimp.ru)\nДата: {$date} в {$slot} МСК\n\nИмя: {$name}\nКонтакт: {$contact}\n"
    . ($topic !== '' ? "Задача: {$topic}\n" : '');
  $cfgFile = LEADS_DIR . '/config.php';
  if (is_file($cfgFile) && function_exists('curl_init')) {
    $lcfg = include $cfgFile;
    if (is_array($lcfg) && !empty($lcfg['bot_token']) && !empty($lcfg['chat_id'])) {
      $ch = curl_init('https://api.telegram.org/bot' . $lcfg['bot_token'] . '/sendMessage');
      curl_setopt_array($ch, array(CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8,
        CURLOPT_POSTFIELDS => array('chat_id' => $lcfg['chat_id'], 'text' => $text, 'disable_web_page_preview' => 'true')));
      curl_exec($ch);
    }
  }

  bk_out(200, array('ok' => true, 'booking' => array('date' => $date, 'slot' => $slot, 'name' => $name, 'contact' => $contact)));
}

bk_out(404, array('error' => 'Неизвестное действие'));
