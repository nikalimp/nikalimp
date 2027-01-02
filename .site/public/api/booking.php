<?php
require_once __DIR__ . '/lead-source.php';
require_once __DIR__ . '/verified-events.php';
@ini_set('display_errors', '0');
// API записи на онлайн-консультацию (pop-up календарь в шапке и на страницах).
// Занятость — Google Calendar API freeBusy по общему календарю студии и личным календарям команды:
// слот свободен, только когда свободны все. Список календарей — studio_gcal_cfg() кабинета на том же хостинге
// или ключи studio_calendar_id и team в config.php. В публичный репозиторий адреса календарей не кладём.
// Запись — событие в общем календаре студии с Google Meet; Google сам отправляет клиенту приглашение на почту.
// Доступ — OAuth refresh token Ника в config.php (ключ google, см. scripts/account-config.example.php
// и scripts/google-calendar-token.mjs). Без ключей — запасной путь через iCal-ссылку (booking_ics_url).
// Каждая запись дублируется в leads.jsonl (вкладка «Заявки» NikitOS).
require __DIR__ . '/account-lib.php';
require __DIR__ . '/clients.php';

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
// Новые поля (10.12.2026): почта клиента, событие в Google Календаре, ссылка на Meet
$columns = $db->query('PRAGMA table_info(bookings)')->fetchAll(PDO::FETCH_COLUMN, 1);
foreach (array_merge(array('email', 'event_id', 'meet_url'), array_keys(lead_source(array()))) as $col) {
  if (in_array($col, $columns, true)) continue;
  try {
    $db->exec("ALTER TABLE bookings ADD COLUMN $col TEXT");
  } catch (PDOException $e) {
    // Второй запрос мог добавить столбец между чтением схемы и ALTER TABLE.
    if (!in_array($col, $db->query('PRAGMA table_info(bookings)')->fetchAll(PDO::FETCH_COLUMN, 1), true)) throw $e;
  }
}

$a = preg_replace('/[^a-z_]/', '', (string)acc_v($_GET['a'], 'slots'));
$method = acc_v($_SERVER['REQUEST_METHOD'], 'GET');
$cfg = acc_cfg();
$tz = new DateTimeZone('Europe/Moscow');
$defaultSlots = array('10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00', '18:00');
define('BK_SLOT_MIN', 30);

/* ---------- Google Calendar API ---------- */

function gcal_cfg($cfg) {
  $g = acc_v($cfg['google'], array());
  if (!is_array($g) || empty($g['client_id']) || empty($g['client_secret']) || empty($g['refresh_token'])) return null;
  if (empty($g['calendar_id'])) $g['calendar_id'] = 'primary';
  return $g;
}

function gcal_http($method, $url, $body = null, $token = null, $form = false) {
  if (!function_exists('curl_init')) return array(0, null);
  $ch = curl_init($url);
  $headers = array();
  if ($token) $headers[] = 'Authorization: Bearer ' . $token;
  $opts = array(CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10, CURLOPT_CUSTOMREQUEST => $method);
  if ($body !== null) {
    if ($form) {
      $opts[CURLOPT_POSTFIELDS] = http_build_query($body);
    } else {
      $opts[CURLOPT_POSTFIELDS] = json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
      $headers[] = 'Content-Type: application/json; charset=utf-8';
    }
  }
  $opts[CURLOPT_HTTPHEADER] = $headers;
  curl_setopt_array($ch, $opts);
  $res = curl_exec($ch);
  $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
  curl_close($ch);
  return array($code, is_string($res) ? json_decode($res, true) : null);
}

/** Access token по refresh token; кэш в ACC_DIR до истечения. */
function gcal_token($g) {
  $cache = ACC_DIR . '/gcal-token.json';
  $c = is_file($cache) ? json_decode((string)file_get_contents($cache), true) : null;
  if (is_array($c) && !empty($c['access_token']) && acc_v($c['exp'], 0) > time() + 60) return $c['access_token'];
  list($code, $d) = gcal_http('POST', 'https://oauth2.googleapis.com/token', array(
    'client_id' => $g['client_id'], 'client_secret' => $g['client_secret'],
    'refresh_token' => $g['refresh_token'], 'grant_type' => 'refresh_token',
  ), null, true);
  if ($code !== 200 || empty($d['access_token'])) {
    error_log('booking: google token error ' . $code . ' ' . json_encode($d));
    return null;
  }
  @file_put_contents($cache, json_encode(array('access_token' => $d['access_token'], 'exp' => time() + (int)acc_v($d['expires_in'], 3000))), LOCK_EX);
  @chmod($cache, 0600);
  return $d['access_token'];
}

/** Календари для проверки занятости: основной Ника, общий студии и личные команды. Первый — обязательный. */
function gcal_team($g) {
  $cabinet = dirname(dirname(__DIR__)) . '/cabinet.nikalimp.ru/api/studio-gcal.php';
  if ((empty($g['studio_calendar_id']) || empty($g['team'])) && is_file($cabinet)) {
    try {
      require_once $cabinet;
      $c = function_exists('studio_gcal_cfg') ? studio_gcal_cfg() : null;
      if (is_array($c)) $g += $c;
    } catch (Throwable $e) {
      error_log('booking: studio calendar config error');
    }
  }
  $g['busy_ids'] = array_values(array_unique(array_filter(array_merge(
    array($g['calendar_id'], (string)acc_v($g['studio_calendar_id'], '')),
    array_values((array)acc_v($g['team'], array()))
  ))));
  if (empty($g['studio_calendar_id'])) error_log('booking: studio calendar is not configured, only the main calendar is checked');
  return $g;
}

/**
 * Занятые интервалы [startTs, endTs] из freeBusy. Кэш 60 с (для записи — без кэша).
 * null — Google не ответил или не отдал основной либо общий календарь. Личный календарь сотрудника
 * без доступа запись не останавливает: его встречи с клиентами стоят и в общем календаре.
 */
function gcal_freebusy($g, $fresh) {
  $g = gcal_team($g);
  $cache = ACC_DIR . '/gcal-busy-team.json';
  if (!$fresh && is_file($cache) && filemtime($cache) > time() - 60) {
    $c = json_decode((string)file_get_contents($cache), true);
    if (is_array($c)) return $c;
  }
  $token = gcal_token($g);
  if (!$token) return null;
  list($code, $d) = gcal_http('POST', 'https://www.googleapis.com/calendar/v3/freeBusy', array(
    'timeMin' => gmdate('Y-m-d\TH:i:s\Z'),
    'timeMax' => gmdate('Y-m-d\TH:i:s\Z', time() + 40 * 86400),
    'items' => array_map(function ($id) { return array('id' => $id); }, $g['busy_ids']),
  ), $token);
  $required = array($g['calendar_id'], (string)acc_v($g['studio_calendar_id'], ''));
  $ranges = array();
  foreach ($g['busy_ids'] as $i => $id) {
    $cal = $code === 200 && is_array($d) && isset($d['calendars'][$id]) ? $d['calendars'][$id] : null;
    if (!is_array($cal) || !empty($cal['errors'])) {
      error_log('booking: freeBusy error ' . $code . ', calendar #' . $i);
      if (in_array($id, $required, true)) return null;
      continue;
    }
    foreach ((array)acc_v($cal['busy'], array()) as $b) {
      $s = strtotime((string)acc_v($b['start'], ''));
      $e = strtotime((string)acc_v($b['end'], ''));
      if ($s && $e) $ranges[] = array($s, $e);
    }
  }
  @file_put_contents($cache, json_encode($ranges), LOCK_EX);
  return $ranges;
}

/** Событие с Google Meet и приглашением клиенту. Возвращает [event_id, meet_url] или null. */
function gcal_create_event($g, $date, $slot, $tz, $name, $email, $telegram, $topic) {
  $g = gcal_team($g);
  $token = gcal_token($g);
  if (!$token) return null;
  $start = DateTime::createFromFormat('Y-m-d H:i', $date . ' ' . $slot, $tz);
  $end = clone $start;
  $end->modify('+' . BK_SLOT_MIN . ' minutes');
  $desc = "Онлайн-консультация с nikalimp.ru\n\nКлиент: {$name}\nTelegram: {$telegram}\nПочта: {$email}";
  if ($topic !== '') $desc .= "\nЗадача: {$topic}";
  $desc .= "\n\nЕсли планы изменятся, напишите в Telegram: https://t.me/nikitaaalimpiev";
  $event = array(
    'summary' => "Консультация NikAlimp — {$name}",
    'description' => $desc,
    'start' => array('dateTime' => $start->format('Y-m-d\TH:i:s'), 'timeZone' => 'Europe/Moscow'),
    'end' => array('dateTime' => $end->format('Y-m-d\TH:i:s'), 'timeZone' => 'Europe/Moscow'),
    'attendees' => array(array('email' => $email, 'displayName' => $name)),
    'conferenceData' => array('createRequest' => array(
      'requestId' => bin2hex(random_bytes(8)),
      'conferenceSolutionKey' => array('type' => 'hangoutsMeet'),
    )),
    'reminders' => array('useDefault' => true),
  );
  // Общий календарь видит вся команда. Если он недоступен, встреча уходит в основной календарь Ника.
  $code = 0;
  $d = null;
  foreach (array_unique(array_filter(array((string)acc_v($g['studio_calendar_id'], ''), $g['calendar_id']))) as $cal) {
    list($code, $d) = gcal_http('POST', 'https://www.googleapis.com/calendar/v3/calendars/' . rawurlencode($cal)
      . '/events?conferenceDataVersion=1&sendUpdates=all', $event, $token);
    // Повторяем только при явном отказе: после обрыва связи событие могло создаться, и клиент получил бы два приглашения
    if ($code < 400 || $code >= 500) break;
  }
  if ($code < 200 || $code >= 300 || empty($d['id'])) {
    error_log('booking: event insert error ' . $code . ' ' . json_encode($d));
    return null;
  }
  return array($d['id'], (string)acc_v($d['hangoutLink'], ''));
}

/* ---------- Запасной путь: iCal-ссылка ---------- */

/** Занятые интервалы из приватной iCal-ссылки (кэш 5 минут). Повторяющиеся встречи не разворачивает. */
function ics_busy_ranges($cfg) {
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

/** Занятость: Google API, если настроен; иначе iCal. null — Google настроен, но не ответил. */
function busy_ranges($cfg, $fresh = false) {
  $g = gcal_cfg($cfg);
  if ($g) return gcal_freebusy($g, $fresh);
  return ics_busy_ranges($cfg);
}

function is_busy($date, $slot, $tz, $ranges) {
  if (empty($ranges)) return false;
  $dt = DateTime::createFromFormat('Y-m-d H:i', $date . ' ' . $slot, $tz);
  if (!$dt) return false;
  $start = $dt->getTimestamp();
  $end = $start + BK_SLOT_MIN * 60;
  foreach ($ranges as $r) {
    if ($start < $r[1] && $end > $r[0]) return true;
  }
  return false;
}

/* ---------- Слоты ---------- */

if ($a === 'slots') {
  $daysCount = max(7, min(21, (int)acc_v($_GET['days'], 14)));
  $now = new DateTime('now', $tz);
  $minTs = $now->getTimestamp() + 2 * 3600; // не раньше чем через 2 часа
  $st = $db->prepare('SELECT date, slot FROM bookings WHERE date >= ?');
  $st->execute(array($now->format('Y-m-d')));
  $booked = array();
  foreach ($st->fetchAll() as $r) $booked[$r['date'] . '|' . $r['slot']] = true;

  $busy = busy_ranges($cfg);
  if ($busy === null) bk_out(503, array('error' => 'Календарь временно недоступен'));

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
        if (is_busy($dStr, $slot, $tz, $busy)) continue;
        $free[] = $slot;
      }
      if (!empty($free)) $days[] = array('date' => $dStr, 'dow' => $dow, 'slots' => $free);
    }
    $cur->modify('+1 day');
  }
  bk_out(200, array('ok' => true, 'tz' => 'МСК (UTC+3)', 'source' => gcal_cfg($cfg) ? 'google' : 'ics', 'days' => $days));
}

/* ---------- Запись ---------- */

if ($a === 'book') {
  if ($method !== 'POST') bk_out(405, array('error' => 'Метод не поддерживается'));
  $in = json_decode(file_get_contents('php://input'), true);
  if (!is_array($in)) $in = array();
  if (acc_v($in['consent']) !== true) bk_out(400, array('error' => 'Нужно согласие на обработку персональных данных'));

  $date = (string)acc_v($in['date'], '');
  $slot = (string)acc_v($in['slot'], '');
  $name = acc_clean(acc_v($in['name'], ''), 80);
  $email = strtolower(acc_clean(acc_v($in['email'], ''), 120));
  $tgRaw = acc_clean(acc_v($in['telegram'], ''), 64);
  $topic = acc_clean(acc_v($in['topic'], ''), 300);
  $ip = acc_v($_SERVER['HTTP_X_REAL_IP'], acc_v($_SERVER['REMOTE_ADDR'], ''));

  if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) || !in_array($slot, $defaultSlots)) {
    bk_out(400, array('error' => 'Выберите корректную дату и время'));
  }
  $slotDt = DateTime::createFromFormat('Y-m-d H:i', $date . ' ' . $slot, $tz);
  if (!$slotDt || $slotDt->getTimestamp() < time() + 3600 || (int)$slotDt->format('N') > 5) {
    bk_out(400, array('error' => 'Это время уже недоступно — выберите другой слот'));
  }
  if ($name === '') bk_out(400, array('error' => 'Укажите имя'));
  // Telegram: @username, username или ссылка t.me/username
  $tg = preg_replace('~^(https?://)?(t\.me|telegram\.me)/~i', '', $tgRaw);
  $tg = ltrim($tg, '@');
  if (!preg_match('/^[A-Za-z][A-Za-z0-9_]{4,31}$/', $tg)) bk_out(400, array('error' => 'Укажите Telegram в формате @username'));
  $telegram = '@' . $tg;
  if (!filter_var($email, FILTER_VALIDATE_EMAIL)) bk_out(400, array('error' => 'Укажите почту — на неё придёт приглашение на встречу'));

  $st = $db->prepare('SELECT COUNT(*) FROM bookings WHERE ip = ? AND created_at > ?');
  $st->execute(array($ip, date('c', time() - 3600)));
  if ((int)$st->fetchColumn() >= 5) bk_out(429, array('error' => 'Слишком много записей за час'));

  $busy = busy_ranges($cfg, true);
  if ($busy === null) bk_out(503, array('error' => 'Календарь временно недоступен — напишите в Telegram @nikitaaalimpiev'));
  if (is_busy($date, $slot, $tz, $busy)) {
    bk_out(409, array('error' => 'Это время уже занято — выберите другой слот'));
  }

  $source = lead_source($in);
  try {
    $db->prepare('INSERT INTO bookings (date, slot, name, contact, email, topic, ip, created_at, utm_source, utm_medium, utm_campaign, utm_content, utm_term, referrer, landing) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      ->execute(array_merge(array($date, $slot, $name, $telegram, $email, $topic, $ip, date('c')), array_values($source)));
    $id = (int)$db->lastInsertId();
  } catch (Exception $e) {
    bk_out(409, array('error' => 'Это время только что заняли — выберите другой слот'));
  }

  // Бронь подтверждает уникальная запись слота. Приглашение отправляется отдельно.
  $confirmed = ve_record('booking_confirmed', (string)$id, null, $in);

  // Событие в Google Календаре + приглашение клиенту на почту
  $invite = false;
  $meet = '';
  $g = gcal_cfg($cfg);
  if ($g) {
    $ev = gcal_create_event($g, $date, $slot, $tz, $name, $email, $telegram, $topic);
    if ($ev) {
      $invite = true;
      $meet = $ev[1];
      $db->prepare('UPDATE bookings SET event_id = ?, meet_url = ? WHERE id = ?')->execute(array($ev[0], $meet, $id));
      @unlink(ACC_DIR . '/gcal-busy-team.json'); // слот сразу пропадёт у следующих посетителей
    }
  }

  // Заявка в общий leads.jsonl (вкладка «Заявки» NikitOS)
  $task = "Онлайн-консультация: {$date} в {$slot} МСК. Почта: {$email}"
    . ($invite ? '. Приглашение отправлено' : '. Событие в календаре НЕ создано — пришлите ссылку вручную')
    . ($topic !== '' ? ". Задача: {$topic}" : '');
  $lead = $source + array(
    'time' => date('c'), 'name' => $name, 'contact' => $telegram, 'site' => '',
    'task' => acc_clean($task, 500), 'offer' => 'consultation', 'page' => '/', 'ip' => $ip,
  );
  @mkdir(LEADS_DIR, 0700, true);
  @file_put_contents(LEADS_DIR . '/leads.jsonl', json_encode($lead, JSON_UNESCAPED_UNICODE) . "\n", FILE_APPEND | LOCK_EX);

  // Карточка клиента: пользователь кабинета или посетитель с cookie. Контакты из формы дописываем в карточку.
  try {
    $me = acc_user();
    $c = $me ? client_for_user($db, $me) : client_from_cookie($db, true, 'booking');
    if (!$me) $db->prepare('UPDATE clients SET name = COALESCE(name, ?), contact = COALESCE(contact, ?) WHERE id = ?')->execute(array($name, $telegram, $c['id']));
    client_event($db, $c['id'], 'booking', "Консультация {$date} в {$slot} МСК", $invite ? 'Приглашение отправлено на почту' : '', array('booking_id' => $id));
  } catch (Throwable $e) {
    // карточка вторична
  }

  studio_notify_booking(array(
    'date' => $date, 'slot' => $slot, 'name' => $name, 'telegram' => $telegram,
    'email' => $email, 'topic' => $topic, 'meet' => $meet, 'invite' => $invite,
  ) + $source);

  bk_out(200, array('ok' => true, 'confirmed' => $confirmed, 'invite' => $invite, 'booking' => array('date' => $date, 'slot' => $slot, 'name' => $name, 'email' => $email, 'meet' => $meet)));
}

bk_out(404, array('error' => 'Неизвестное действие'));
