<?php
if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === basename(__FILE__)) {
  http_response_code(404);
  exit;
}

define('VE_DIR', dirname(__DIR__, 3) . '/nikalimp-verified');
define('VE_DB', VE_DIR . '/events.sqlite');

function ve_today() {
  return new DateTimeImmutable('today', new DateTimeZone('Europe/Moscow'));
}

function ve_db($init = false, $readOnly = false) {
  if (!$init && !is_file(VE_DB)) throw new RuntimeException('Collection not initialized');
  $db = new PDO('sqlite:' . VE_DB, null, null, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_TIMEOUT => 5,
    PDO::SQLITE_ATTR_OPEN_FLAGS => $readOnly ? PDO::SQLITE_OPEN_READONLY
      : (PDO::SQLITE_OPEN_READWRITE | ($init ? PDO::SQLITE_OPEN_CREATE : 0)),
  ]);
  return $db;
}

// Только явный запуск после выкладки всех обработчиков. Повтор не меняет начало.
function ve_init() {
  if (PHP_SAPI !== 'cli') throw new RuntimeException();
  umask(0077);
  if (!is_dir(VE_DIR) && !mkdir(VE_DIR, 0700)) throw new RuntimeException();
  $db = ve_db(true);
  $db->beginTransaction();
  $db->exec('CREATE TABLE IF NOT EXISTS collection (singleton INTEGER PRIMARY KEY, first_day TEXT NOT NULL, salt TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, day TEXT NOT NULL, kind TEXT NOT NULL, diagnostic TEXT);
    CREATE INDEX IF NOT EXISTS by_day ON events(day);
    CREATE TABLE IF NOT EXISTS recent (fingerprint TEXT PRIMARY KEY, expires INTEGER NOT NULL)');
  $db->prepare('INSERT OR IGNORE INTO collection VALUES (1, ?, ?)')->execute([
    ve_today()->modify('+1 day')->format('Y-m-d'), bin2hex(random_bytes(32))
  ]);
  $db->commit();
  return $db->query('SELECT first_day FROM collection')->fetchColumn();
}

function ve_excluded($in) {
  foreach (['test','is_test','honeypot','company','idea','repeat'] as $flag) {
    if (!empty($in[$flag])) return true;
  }
  foreach (['name','contact','email','offer','task','topic','utm_source','telegram'] as $field) {
    if (!is_string($in[$field] ?? '')) continue;
    if (preg_match('/^@?(?:test|тест)(?:[\s_@.\d-]|$)|@(?:example\.(?:com|org|net)|[^@]+\.test)$/iu', trim((string)($in[$field] ?? '')))) return true;
  }
  return in_array($in['offer'] ?? '', ['backlog-idea','idea'], true)
    || strpos($_SERVER['HTTP_ORIGIN'] ?? '', 'http://localhost') === 0;
}

function ve_failure() {
  // Сбой аналитики не должен сорвать отправку. Закрываем день для отчётов.
  @touch(VE_DIR . '/gap-' . ve_today()->format('Y-m-d'));
  error_log('verified-events: storage unavailable');
}

function ve_record($kind, $token, $diagnostic = null, $in = [], $lead = null) {
  try {
    if (ve_excluded($in) || ($lead && ve_excluded($lead))) return false;
    $db = ve_db();
    // Блокировка до чтения защищает от одновременных POST.
    $db->exec('BEGIN IMMEDIATE');
    $salt = $db->query('SELECT salt FROM collection WHERE singleton=1')->fetchColumn();
    if (!$salt) throw new RuntimeException();
    if ($lead) {
      // Краткосрочный ключ повторов, в том числе без JS. В события он не попадает.
      $fields = [$lead['name'], strtolower($lead['contact']), $lead['site'], $lead['task'], $lead['offer']];
      $key = hash_hmac('sha256', serialize($fields), $salt);
      $db->prepare('DELETE FROM recent WHERE expires<=?')->execute([time()]);
      $recent = $db->prepare('INSERT OR IGNORE INTO recent VALUES (?, ?)');
      $recent->execute([$key, time() + 86400]);
      if (!$recent->rowCount()) {
        $db->exec('ROLLBACK');
        return false;
      }
    }
    $id = hash_hmac('sha256', $kind . ':' . ($token ?? random_bytes(32)), $salt);
    $insert = $db->prepare('INSERT OR IGNORE INTO events VALUES (?, ?, ?, ?)');
    $insert->execute([$id, ve_today()->format('Y-m-d'), $kind, $diagnostic]);
    $added = $insert->rowCount() === 1;
    $db->exec($added ? 'COMMIT' : 'ROLLBACK');
    return $added;
  } catch (Throwable $e) {
    ve_failure();
    return false;
  }
}
