<?php
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require_once __DIR__ . '/verified-events.php';
if (($argv[1] ?? '') === '--init') {
  echo ve_init(), PHP_EOL;
  exit;
}

function ve_date($value) {
  $day = DateTimeImmutable::createFromFormat('!Y-m-d', $value, new DateTimeZone('Europe/Moscow'));
  return $day && $day->format('Y-m-d') === $value && $value >= '0001-01-01' ? $day : null;
}

function ve_window($from, $to) {
  $start = ve_date($from);
  $end = ve_date($to);
  if (!$start || !$end || $start > $end || $end >= ve_today() || !is_file(VE_DB)) return null;
  $db = ve_db(false, true);
  $db->beginTransaction();
  $first = $db->query('SELECT first_day FROM collection WHERE singleton=1')->fetchColumn();
  if (!$first || !ve_date($first) || $from < $first) return null;
  $daily = [];
  for ($day = $start; $day <= $end; $day = $day->modify('+1 day')) {
    $key = $day->format('Y-m-d');
    if (file_exists(VE_DIR . '/gap-' . $key)) return null;
    $daily[$key] = [];
  }
  $query = $db->prepare('SELECT day,id,kind FROM events WHERE day BETWEEN ? AND ? ORDER BY day,id');
  $query->execute([$from, $to]);
  foreach ($query as $row) {
    // Отсев выполняется до записи.
    $daily[$row['day']][] = ['id' => $row['id'], 'kind' => $row['kind'],
      'test' => false, 'honeypot' => false, 'idea' => false, 'repeat' => false];
  }
  return $daily;
}

if (($argv[1] ?? '') === '--first-day') {
  try {
    $first = ve_db(false, true)->query('SELECT first_day FROM collection WHERE singleton=1')->fetchColumn();
    if (!$first || !ve_date($first)) exit(1);
    echo $first, PHP_EOL;
    exit;
  } catch (Throwable $e) { exit(1); }
}

try {
  $days = $argc === 3 ? ve_window($argv[1], $argv[2]) : null;
} catch (Throwable $e) {
  $days = null;
}
echo json_encode(['site' => 'nikalimp.ru', 'source' => 'server', 'timezone' => 'Europe/Moscow',
  'complete' => $days !== null, 'daily' => (object)$days], JSON_UNESCAPED_SLASHES), PHP_EOL;
