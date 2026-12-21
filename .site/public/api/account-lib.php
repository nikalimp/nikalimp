<?php
// Общий код личного кабинета /account/ (02.12.2026): база, сессия, заявки. Подключают account.php и wordstat.php.
// Прямой запрос к файлу ничего не делает.
if (basename(isset($_SERVER['SCRIPT_FILENAME']) ? $_SERVER['SCRIPT_FILENAME'] : '') === basename(__FILE__)) { http_response_code(404); exit; }

// Данные — ВНЕ папки сайта (rsync --delete при выкладке их не трогает):
//   /var/www/u3672757/data/account/account.sqlite — пользователи, входы, сессии, аудиты, заказы
//   /var/www/u3672757/data/account/config.php     — секрет бота, логины для доступа, ключ нейросети (образец — scripts/account-config.example.php)
//   /var/www/u3672757/data/account/avatars/       — аватарки 256×256
//   /var/www/u3672757/data/account/snapshots/<id>.json — данные кабинета клиента, их кладёт плагин NikitOS по SSH
// Тесты (scripts/*.test.php) задают свои папки до подключения файла.
if (!defined('ACC_DIR')) define('ACC_DIR', dirname(dirname(dirname(__DIR__))) . '/account');
if (!defined('LEADS_DIR')) define('LEADS_DIR', dirname(dirname(dirname(__DIR__))) . '/leads');
define('ACC_COOKIE', 'nk_sess');
define('ACC_SESSION_DAYS', 90);

function acc_v(&$x, $d = null) { return isset($x) ? $x : $d; }

function acc_cfg() {
  static $cfg = null;
  if ($cfg === null) {
    $f = ACC_DIR . '/config.php';
    $cfg = is_file($f) ? (include $f) : array();
    if (!is_array($cfg)) $cfg = array();
  }
  return $cfg;
}

function acc_db($reset = false) {
  static $db = null;
  if ($reset) $db = null;
  if ($db) return $db;
  @mkdir(ACC_DIR, 0700, true);
  $db = new PDO('sqlite:' . ACC_DIR . '/account.sqlite');
  $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
  $db->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
  $db->exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
  $db->exec('CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT, tg_id TEXT UNIQUE NOT NULL, tg_username TEXT, tg_name TEXT,
    name TEXT, email TEXT, birthday TEXT, avatar INTEGER DEFAULT 0, project_limit INTEGER DEFAULT 2,
    onboarding TEXT, onboarded_at TEXT, consent_at TEXT, created_at TEXT NOT NULL, seen_at TEXT)');
  $db->exec('CREATE TABLE IF NOT EXISTS logins (
    token TEXT PRIMARY KEY, created_at INTEGER NOT NULL, ip TEXT, tg_id TEXT, tg_username TEXT, tg_name TEXT,
    code_hash TEXT, attempts INTEGER DEFAULT 0, used INTEGER DEFAULT 0, link_scope TEXT NOT NULL DEFAULT \'\')');
  $db->exec('CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires_at INTEGER NOT NULL)');
  $db->exec('CREATE TABLE IF NOT EXISTS email_identities (user_id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL)');
  $db->exec('CREATE TABLE IF NOT EXISTS email_codes (
    token_hash TEXT PRIMARY KEY, code_hash TEXT, email TEXT NOT NULL, scope TEXT NOT NULL,
    ip TEXT NOT NULL, created_at INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0)');
  $db->exec('CREATE TABLE IF NOT EXISTS audits (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, project_id INTEGER DEFAULT 0, url TEXT NOT NULL, mode TEXT NOT NULL,
    score INTEGER NOT NULL, report TEXT, summary TEXT, created_at TEXT NOT NULL)');
  $db->exec('CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, url TEXT NOT NULL, host TEXT NOT NULL, created_at TEXT NOT NULL,
    category TEXT, name TEXT, description TEXT, sort_order INTEGER DEFAULT 0,
    UNIQUE(user_id, host))');
  $db->exec('CREATE TABLE IF NOT EXISTS roadmap (
    user_id INTEGER NOT NULL, project_id INTEGER NOT NULL, step_id TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, project_id, step_id))');
  $db->exec('CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, kind TEXT NOT NULL, note TEXT, created_at TEXT NOT NULL)');
  $db->exec('CREATE TABLE IF NOT EXISTS usage (user_id INTEGER NOT NULL, kind TEXT NOT NULL, month TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, kind, month))');
  try { $db->exec('ALTER TABLE audits ADD COLUMN project_id INTEGER DEFAULT 0'); } catch (Exception $e) {}
  try { $db->exec('ALTER TABLE users ADD COLUMN project_limit INTEGER DEFAULT 2'); } catch (Exception $e) {}
  try { $db->exec('ALTER TABLE projects ADD COLUMN category TEXT'); } catch (Exception $e) {}
  try { $db->exec('ALTER TABLE projects ADD COLUMN name TEXT'); } catch (Exception $e) {}
  try { $db->exec('ALTER TABLE projects ADD COLUMN description TEXT'); } catch (Exception $e) {}
  try { $db->exec('ALTER TABLE projects ADD COLUMN sort_order INTEGER DEFAULT 0'); } catch (Exception $e) {}
  try { $db->exec("ALTER TABLE logins ADD COLUMN link_scope TEXT NOT NULL DEFAULT ''"); } catch (Exception $e) {}
  return $db;
}

/** Пользователь текущей сессии или null. */
function acc_user() {
  $tok = acc_v($_COOKIE[ACC_COOKIE], '');
  if (!is_string($tok) || !preg_match('/^[a-f0-9]{64}$/', $tok)) return null;
  $db = acc_db();
  $st = $db->prepare('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.hash = ? AND s.expires_at > ?');
  $st->execute(array(hash('sha256', $tok), time()));
  $u = $st->fetch();
  return $u ? $u : null;
}

function acc_create_session($db, $userId) {
  $session = bin2hex(random_bytes(32));
  $db->prepare('INSERT INTO sessions (hash, user_id, expires_at) VALUES (?, ?, ?)')
    ->execute(array(hash('sha256', $session), $userId, time() + ACC_SESSION_DAYS * 86400));
  $db->prepare('DELETE FROM sessions WHERE expires_at < ?')->execute(array(time()));
  return $session;
}

function acc_recent_session($db, $hash) {
  $st = $db->prepare('SELECT 1 FROM sessions WHERE hash = ? AND expires_at > ?');
  $st->execute(array($hash, time() + ACC_SESSION_DAYS * 86400 - 900));
  return (bool)$st->fetchColumn();
}

function acc_session_cookie($session, $secure, $sameSite = 'Lax') {
  setcookie(ACC_COOKIE, $session, array('expires' => time() + ACC_SESSION_DAYS * 86400, 'path' => '/',
    'secure' => $secure, 'httponly' => true, 'samesite' => $sameSite));
}

function acc_login_email($userId) {
  $st = acc_db()->prepare('SELECT email FROM email_identities WHERE user_id = ?');
  $st->execute(array($userId));
  return $st->fetchColumn() ?: null;
}

function acc_has_telegram($user) {
  return ctype_digit((string)($user['tg_id'] ?? ''));
}

function acc_contact($user) {
  if (!empty($user['tg_username'])) return '@' . $user['tg_username'];
  if (acc_has_telegram($user)) return 'tg://user?id=' . $user['tg_id'];
  return acc_login_email($user['id']) ?? '';
}

/** Расход в месяц: сколько осталось из $limit; $take — списать одну единицу. */
function acc_quota($userId, $kind, $limit, $take = false) {
  $db = acc_db();
  $m = date('Y-m');
  $st = $db->prepare('SELECT n FROM usage WHERE user_id = ? AND kind = ? AND month = ?');
  $st->execute(array($userId, $kind, $m));
  $n = (int)$st->fetchColumn();
  if ($take) {
    $db->prepare('INSERT INTO usage (user_id, kind, month, n) VALUES (?, ?, ?, 1) ON CONFLICT(user_id, kind, month) DO UPDATE SET n = n + 1')
      ->execute(array($userId, $kind, $m));
    $n++;
  }
  return max(0, $limit - $n);
}

function acc_clean($s, $max) {
  $s = trim(preg_replace('/\s+/u', ' ', strip_tags((string)$s)));
  return mb_substr($s, 0, $max, 'UTF-8');
}

/** Заявка в тот же файл, что у формы LeadForm: плагин NikitOS забирает его по SSH во вкладку «Заявки». */
function acc_lead($user, $offer, $site, $task) {
  $contact = acc_contact($user);
  $name = $user['name'] ? $user['name'] : ($user['tg_name'] ? $user['tg_name'] : 'Без имени');
  $lead = array(
    'time' => date('c'), 'name' => acc_clean($name, 80), 'contact' => $contact,
    'site' => acc_clean($site, 200), 'task' => acc_clean('ЛК #' . $user['id'] . '. ' . $task, 4000),
    'offer' => preg_replace('/[^a-z0-9_-]/', '', $offer), 'page' => '/account/',
    'ip' => acc_v($_SERVER['HTTP_X_REAL_IP'], acc_v($_SERVER['REMOTE_ADDR'], '')),
  );
  @mkdir(LEADS_DIR, 0700, true);
  @file_put_contents(LEADS_DIR . '/leads.jsonl', json_encode($lead, JSON_UNESCAPED_UNICODE) . "\n", FILE_APPEND | LOCK_EX);
}

/** Склеивает заказы одного пользователя за последние 24 часа в одну карточку в leads.jsonl. */
function acc_lead_merged($user, $offer, $site, $itemText) {
  @mkdir(LEADS_DIR, 0700, true);
  $file = LEADS_DIR . '/leads.jsonl';
  $cleanOffer = preg_replace('/[^a-z0-9_-]/', '', $offer);
  $cleanItem = acc_clean($itemText, 400);
  $prefix = 'ЛК #' . $user['id'] . '. ';
  $cutoff = time() - 86400;

  $fp = @fopen($file, 'c+');
  if (!$fp) { acc_lead($user, $cleanOffer, $site, $cleanItem); return; }
  flock($fp, LOCK_EX);
  $raw = stream_get_contents($fp);
  $lines = $raw === '' ? array() : explode("\n", rtrim($raw, "\n"));
  $merged = false;

  for ($i = count($lines) - 1; $i >= 0; $i--) {
    $row = json_decode($lines[$i], true);
    if (!is_array($row)) continue;
    $ts = isset($row['time']) ? strtotime($row['time']) : 0;
    if ($ts < $cutoff) break;
    if (acc_v($row['offer'], '') === $cleanOffer && strpos((string)acc_v($row['task'], ''), $prefix) === 0) {
      $task = (string)$row['task'];
      if (strpos($task, $cleanItem) === false) {
        $row['task'] = acc_clean($task . '; ' . $cleanItem, 4000);
      }
      if ($site && empty($row['site'])) $row['site'] = acc_clean($site, 200);
      $row['time'] = date('c');
      $lines[$i] = json_encode($row, JSON_UNESCAPED_UNICODE);
      $merged = true;
      break;
    }
  }

  if (!$merged) {
    $contact = acc_contact($user);
    $name = $user['name'] ? $user['name'] : ($user['tg_name'] ? $user['tg_name'] : 'Без имени');
    $lines[] = json_encode(array(
      'time' => date('c'), 'name' => acc_clean($name, 80), 'contact' => $contact,
      'site' => acc_clean($site, 200), 'task' => acc_clean($prefix . $cleanItem, 4000),
      'offer' => $cleanOffer, 'page' => '/account/',
      'ip' => acc_v($_SERVER['HTTP_X_REAL_IP'], acc_v($_SERVER['REMOTE_ADDR'], '')),
    ), JSON_UNESCAPED_UNICODE);
  }

  ftruncate($fp, 0);
  rewind($fp);
  fwrite($fp, implode("\n", $lines) . "\n");
  fflush($fp);
  flock($fp, LOCK_UN);
  fclose($fp);
}

require_once __DIR__ . '/studio-notify.php';
