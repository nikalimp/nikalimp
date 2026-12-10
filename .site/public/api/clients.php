<?php
// Карточка клиента (10.12.2026): одна запись на человека с первого ввода адреса сайта.
// Посетитель без входа получает cookie nk_cid, к ней привязывается карточка и аудит.
// После входа карточка связывается с пользователем кабинета, а все действия попадают в ленту client_events.
// Лента — это колокольчик в кабинете. Сообщения Ника пишет CRM через client_message (секрет бота).
// IP не храним: лимит считаем по хэшу IP, записи старше часа удаляются.

define('CLIENT_COOKIE', 'nk_cid');

function clients_db($db) {
  static $ready = false;
  if ($ready) return;
  $db->exec('CREATE TABLE IF NOT EXISTS clients (
    id INTEGER PRIMARY KEY AUTOINCREMENT, ckey TEXT UNIQUE, user_id INTEGER UNIQUE, site TEXT, name TEXT, contact TEXT,
    source TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)');
  $db->exec('CREATE TABLE IF NOT EXISTS client_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT, client_id INTEGER NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT,
    data TEXT, author TEXT NOT NULL DEFAULT \'client\', created_at TEXT NOT NULL, read_at TEXT)');
  $db->exec('CREATE INDEX IF NOT EXISTS client_events_client ON client_events (client_id, id)');
  $db->exec('CREATE TABLE IF NOT EXISTS hits (k TEXT NOT NULL, ts INTEGER NOT NULL)');
  $ready = true;
}

/** Не больше $max действий $kind в час с одного IP. IP хранится только хэшем. */
function client_rate($db, $kind, $max) {
  clients_db($db);
  $ip = (string)acc_v($_SERVER['HTTP_X_REAL_IP'], acc_v($_SERVER['REMOTE_ADDR'], '0'));
  $k = $kind . ':' . substr(hash('sha256', $ip . '|' . date('Y-m-d')), 0, 32);
  $db->prepare('DELETE FROM hits WHERE ts < ?')->execute(array(time() - 3600));
  $st = $db->prepare('SELECT COUNT(*) FROM hits WHERE k = ?');
  $st->execute(array($k));
  if ((int)$st->fetchColumn() >= $max) return false;
  $db->prepare('INSERT INTO hits (k, ts) VALUES (?, ?)')->execute(array($k, time()));
  return true;
}

function client_cookie_key() {
  $k = acc_v($_COOKIE[CLIENT_COOKIE], '');
  return is_string($k) && preg_match('/^[a-f0-9]{24}$/', $k) ? $k : '';
}

function client_set_cookie($key) {
  $origin = (string)acc_v($_SERVER['HTTP_ORIGIN'], '');
  $secure = !preg_match('~^http://localhost~', $origin);
  setcookie(CLIENT_COOKIE, $key, array('expires' => time() + 365 * 86400, 'path' => '/', 'secure' => $secure, 'httponly' => true, 'samesite' => 'Lax'));
}

function client_by($db, $col, $val) {
  $st = $db->prepare('SELECT * FROM clients WHERE ' . $col . ' = ?');
  $st->execute(array($val));
  $c = $st->fetch();
  return $c ? $c : null;
}

/** Карточка посетителя по cookie. $create — завести новую, если её нет. */
function client_from_cookie($db, $create = false, $source = '') {
  clients_db($db);
  $key = client_cookie_key();
  if ($key) {
    $c = client_by($db, 'ckey', $key);
    if ($c) return $c;
  }
  if (!$create) return null;
  $key = bin2hex(random_bytes(12));
  $now = date('c');
  $db->prepare('INSERT INTO clients (ckey, source, created_at, updated_at) VALUES (?, ?, ?, ?)')->execute(array($key, $source, $now, $now));
  client_set_cookie($key);
  return client_by($db, 'ckey', $key);
}

/** Карточка пользователя кабинета: своя, иначе карточка посетителя из cookie (если она свободна), иначе новая. */
function client_for_user($db, $u) {
  clients_db($db);
  $c = client_by($db, 'user_id', $u['id']);
  $contact = $u['tg_username'] ? '@' . $u['tg_username'] : 'tg://user?id=' . $u['tg_id'];
  $name = $u['name'] ? $u['name'] : $u['tg_name'];
  $now = date('c');
  if (!$c) {
    $guest = client_from_cookie($db, false);
    if ($guest && !$guest['user_id']) {
      $db->prepare('UPDATE clients SET user_id = ?, updated_at = ? WHERE id = ?')->execute(array($u['id'], $now, $guest['id']));
      $c = client_by($db, 'id', $guest['id']);
    } else {
      $db->prepare('INSERT INTO clients (user_id, source, created_at, updated_at) VALUES (?, ?, ?, ?)')->execute(array($u['id'], 'account', $now, $now));
      $c = client_by($db, 'user_id', $u['id']);
    }
  }
  if ($c['contact'] !== $contact || $c['name'] !== $name) {
    $db->prepare('UPDATE clients SET contact = ?, name = ?, updated_at = ? WHERE id = ?')->execute(array($contact, $name, $now, $c['id']));
    $c['contact'] = $contact;
    $c['name'] = $name;
  }
  return $c;
}

function client_event($db, $clientId, $kind, $title, $body = '', $data = null, $author = 'client') {
  clients_db($db);
  $db->prepare('INSERT INTO client_events (client_id, kind, title, body, data, author, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    ->execute(array($clientId, $kind, acc_clean($title, 200), acc_clean($body, 2000), $data === null ? null : json_encode($data, JSON_UNESCAPED_UNICODE), $author, date('c')));
  $db->prepare('UPDATE clients SET updated_at = ? WHERE id = ?')->execute(array(date('c'), $clientId));
}

/** Событие от имени пользователя кабинета. Ошибка ленты не ломает основное действие. */
function client_log($db, $u, $kind, $title, $body = '', $data = null) {
  try {
    $c = client_for_user($db, $u);
    client_event($db, $c['id'], $kind, $title, $body, $data);
  } catch (Throwable $e) {
    // лента вторична
  }
}

function client_events_list($db, $clientId, $limit = 50) {
  $st = $db->prepare('SELECT id, kind, title, body, author, created_at, read_at FROM client_events WHERE client_id = ? ORDER BY id DESC LIMIT ' . (int)$limit);
  $st->execute(array($clientId));
  return array_map(function ($r) { $r['id'] = (int)$r['id']; return $r; }, $st->fetchAll());
}
