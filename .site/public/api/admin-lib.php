<?php
// Студия — рабочее место команды в кабинете /cabinet/ (17.12.2026). Устройство — .site/specs/studio.md.
// Здесь: роли из файла, схема studio_*, журнал, сессия сотрудника и все действия admin.php.
// Роль берётся ТОЛЬКО из data/account/roles.json. Файл пишет плагин NikitOS по SSH, сайт его только читает.
// В этом файле и в admin.php нет кода, который пишет roles.json или роль в базу (тест scripts/studio.test.php).
// Прямой запрос к файлу ничего не делает.
if (basename(isset($_SERVER['SCRIPT_FILENAME']) ? $_SERVER['SCRIPT_FILENAME'] : '') === basename(__FILE__)) { http_response_code(404); exit; }

define('STUDIO_SCHEMA', 2);       // 2 — знания из NikitOS: столбцы ext_* (§10.3)
define('STUDIO_IDLE', 12 * 3600);       // простой сессии сотрудника
define('STUDIO_MAX_SESSION', 7 * 86400); // предел сессии в Студии с момента входа
define('STUDIO_RATE', 120);              // запросов в минуту на пользователя
define('STUDIO_PAGE', 50);
define('STUDIO_AUDIT_PAGE', 100);

class StudioError extends Exception {
  public $status;
  public $field;
  function __construct($status, $message, $field = null) {
    parent::__construct($message);
    $this->status = $status;
    $this->field = $field;
  }
}

/** Время: в тестах подменяется $GLOBALS['STUDIO_NOW']. */
function studio_now() { return isset($GLOBALS['STUDIO_NOW']) ? (int)$GLOBALS['STUDIO_NOW'] : time(); }
function studio_ts($t = null) { return gmdate('Y-m-d\TH:i:s\Z', $t === null ? studio_now() : $t); }

function studio_reset_cache() {
  $GLOBALS['STUDIO_ROLES'] = null;
  $GLOBALS['STUDIO_READY'] = false;
}

// --- Роли --------------------------------------------------------------------------------------------------

/** Роли из файла: [tg_id => роль]. Плохой файл — пустой список (у всех client) и запись roles_invalid. */
function studio_roles() {
  if (isset($GLOBALS['STUDIO_ROLES']) && is_array($GLOBALS['STUDIO_ROLES'])) return $GLOBALS['STUDIO_ROLES'];
  $file = ACC_DIR . '/roles.json';
  $roles = array();
  $problem = null;
  if (!is_file($file)) {
    $problem = null; // файла нет — Студия выключена, это не ошибка
  } else {
    $data = json_decode((string)@file_get_contents($file), true);
    if (!is_array($data)) $problem = 'битый JSON';
    elseif (!isset($data['v']) || $data['v'] !== 1) $problem = 'версия не 1';
    elseif (!isset($data['roles']) || !is_array($data['roles'])) $problem = 'нет списка ролей';
    else {
      foreach ($data['roles'] as $tg => $role) {
        $tg = (string)$tg;
        if (preg_match('/^[0-9]{1,20}$/', $tg) && in_array($role, array('manager', 'admin'), true)) $roles[$tg] = $role;
      }
    }
  }
  if ($problem !== null) {
    $roles = array();
    studio_roles_invalid($problem);
  }
  $GLOBALS['STUDIO_ROLES'] = $roles;
  return $roles;
}

/** Запись roles_invalid в журнал не чаще раза в час. */
function studio_roles_invalid($problem) {
  try {
    $db = acc_db();
    studio_db($db);
    $st = $db->prepare("SELECT v FROM studio_meta WHERE k = 'roles_invalid_at'");
    $st->execute();
    $last = (int)$st->fetchColumn();
    if ($last > studio_now() - 3600) return;
    $db->prepare("INSERT OR REPLACE INTO studio_meta (k, v) VALUES ('roles_invalid_at', ?)")->execute(array((string)studio_now()));
    studio_audit_write($db, null, 'system', 'roles_invalid', 'roles', null, null, array('problem' => $problem), null);
  } catch (Throwable $e) {
    // журнал вторичен: закрытый отказ уже сработал
  }
}

/** Роль пользователя: client | manager | admin. Сравнение по Telegram ID строкой. */
function studio_role($u) {
  if (!$u || !isset($u['tg_id'])) return 'client';
  $roles = studio_roles();
  $tg = (string)$u['tg_id'];
  return isset($roles[$tg]) ? $roles[$tg] : 'client';
}

function studio_is_staff($u) { return in_array(studio_role($u), array('manager', 'admin'), true); }

function studio_user_name($u) {
  if (!empty($u['name'])) return $u['name'];
  if (!empty($u['tg_name'])) return $u['tg_name'];
  if (!empty($u['tg_username'])) return '@' . $u['tg_username'];
  return 'Без имени';
}

/** Сотрудники, которые уже входили в кабинет: [{id, name, role}]. */
function studio_staff($db) {
  $roles = studio_roles();
  if (!$roles) return array();
  $tgs = array_map('strval', array_keys($roles));
  $st = $db->prepare('SELECT id, tg_id, name, tg_name, tg_username FROM users WHERE tg_id IN (' . implode(',', array_fill(0, count($tgs), '?')) . ') ORDER BY id');
  $st->execute($tgs);
  return array_map(function ($u) use ($roles) {
    return array('id' => (int)$u['id'], 'name' => studio_user_name($u), 'role' => $roles[(string)$u['tg_id']]);
  }, $st->fetchAll());
}

// --- Схема -------------------------------------------------------------------------------------------------

function studio_db($db) {
  if (!empty($GLOBALS['STUDIO_READY'])) return;
  $has = $db->query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'studio_meta'")->fetchColumn();
  if ($has) {
    $v = $db->query("SELECT v FROM studio_meta WHERE k = 'schema'")->fetchColumn();
    if ((int)$v >= STUDIO_SCHEMA) { $GLOBALS['STUDIO_READY'] = true; return; }
  }
  $db->exec('BEGIN IMMEDIATE');
  try {
    $db->exec('CREATE TABLE IF NOT EXISTS studio_meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)');
    $db->exec("CREATE TABLE IF NOT EXISTS studio_stages (
      id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'open', position INTEGER NOT NULL,
      archived_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)");
    $db->exec('CREATE TABLE IF NOT EXISTS studio_clients (
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, contact TEXT, telegram TEXT, site TEXT, source TEXT, notes TEXT,
      search TEXT NOT NULL, created_by INTEGER NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT)');
    $db->exec('CREATE INDEX IF NOT EXISTS studio_clients_updated ON studio_clients (deleted_at, updated_at)');
    $db->exec('CREATE TABLE IF NOT EXISTS studio_deals (
      id INTEGER PRIMARY KEY AUTOINCREMENT, client_id INTEGER NOT NULL REFERENCES studio_clients(id), title TEXT NOT NULL,
      search TEXT NOT NULL, stage_id INTEGER NOT NULL REFERENCES studio_stages(id), stage_at TEXT NOT NULL,
      position INTEGER NOT NULL DEFAULT 0, amount INTEGER, outcome TEXT, owner_id INTEGER, created_by INTEGER NOT NULL,
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL, closed_at TEXT, deleted_at TEXT,
      deleted_with INTEGER)'); // id клиента, если сделка ушла в корзину вместе с ним
    $db->exec('CREATE INDEX IF NOT EXISTS studio_deals_stage ON studio_deals (stage_id, position)');
    $db->exec('CREATE INDEX IF NOT EXISTS studio_deals_client ON studio_deals (client_id)');
    $db->exec('CREATE TABLE IF NOT EXISTS studio_audit (
      id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, actor_id INTEGER, actor_role TEXT NOT NULL, action TEXT NOT NULL,
      entity TEXT NOT NULL, entity_id INTEGER, before_json TEXT, after_json TEXT, ip TEXT)');
    $db->exec('CREATE INDEX IF NOT EXISTS studio_audit_entity ON studio_audit (entity, entity_id, id)');
    // Журнал только дописывается. Разрешено одно изменение — обезличить было/стало (делает плагин NikitOS).
    $db->exec("CREATE TRIGGER IF NOT EXISTS studio_audit_no_update BEFORE UPDATE ON studio_audit
      WHEN NOT (NEW.before_json IS '{\"redacted\":true}' AND NEW.after_json IS '{\"redacted\":true}'
        AND NEW.id IS OLD.id AND NEW.at IS OLD.at AND NEW.actor_id IS OLD.actor_id AND NEW.actor_role IS OLD.actor_role
        AND NEW.action IS OLD.action AND NEW.entity IS OLD.entity AND NEW.entity_id IS OLD.entity_id AND NEW.ip IS OLD.ip)
      BEGIN SELECT RAISE(ABORT, 'audit is append-only'); END");
    $db->exec("CREATE TRIGGER IF NOT EXISTS studio_audit_no_delete BEFORE DELETE ON studio_audit
      WHEN OLD.at > strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-1 year')
      BEGIN SELECT RAISE(ABORT, 'audit is kept 1 year'); END");
    $db->exec('CREATE TABLE IF NOT EXISTS studio_sessions (hash TEXT PRIMARY KEY, started_at INTEGER NOT NULL, seen_at INTEGER NOT NULL)');
    $db->exec('CREATE TABLE IF NOT EXISTS studio_hits (user_id INTEGER NOT NULL, ts INTEGER NOT NULL)');
    $db->exec('CREATE INDEX IF NOT EXISTS studio_hits_user ON studio_hits (user_id, ts)');
    if (!(int)$db->query('SELECT COUNT(*) FROM studio_stages')->fetchColumn()) {
      $now = studio_ts();
      $titles = array('Лид', 'Квалификация', 'КП', 'Согласование', 'Оплата', 'Производство', 'Сдача', 'Допродажа');
      $ins = $db->prepare('INSERT INTO studio_stages (title, kind, position, created_at, updated_at) VALUES (?, ?, ?, ?, ?)');
      foreach ($titles as $i => $t) $ins->execute(array($t, 'open', $i, $now, $now));
      $ins->execute(array('Закрыта', 'closed', count($titles), $now, $now));
    }
    // Схема 2: знания из NikitOS (specs/studio.md §10.3). Только ADD COLUMN — старый код эти столбцы не читает.
    studio_add_column($db, 'studio_clients', 'ext_key', 'TEXT');   // ключ проекта NikitOS
    studio_add_column($db, 'studio_clients', 'ext_json', 'TEXT');  // снимок знаний: этап, деньги, SEO, GEO, завод
    studio_add_column($db, 'studio_clients', 'ext_at', 'TEXT');    // когда пришёл снимок
    studio_add_column($db, 'studio_deals', 'ext_key', 'TEXT');
    studio_add_column($db, 'studio_deals', 'ext_json', 'TEXT');    // последние выгруженные этап, сумма, название
    $db->exec('CREATE UNIQUE INDEX IF NOT EXISTS studio_clients_ext ON studio_clients (ext_key) WHERE ext_key IS NOT NULL');
    $db->exec('CREATE UNIQUE INDEX IF NOT EXISTS studio_deals_ext ON studio_deals (ext_key) WHERE ext_key IS NOT NULL');
    $db->prepare("INSERT OR REPLACE INTO studio_meta (k, v) VALUES ('schema', ?)")->execute(array((string)STUDIO_SCHEMA));
    $db->exec('COMMIT');
  } catch (Throwable $e) {
    $db->exec('ROLLBACK');
    throw $e;
  }
  $GLOBALS['STUDIO_READY'] = true;
}

function studio_add_column($db, $table, $col, $type) {
  foreach ($db->query('PRAGMA table_info(' . $table . ')')->fetchAll() as $c) if ($c['name'] === $col) return;
  $db->exec('ALTER TABLE ' . $table . ' ADD COLUMN ' . $col . ' ' . $type);
}

// --- Журнал ------------------------------------------------------------------------------------------------

function studio_audit_write($db, $actorId, $actorRole, $action, $entity, $entityId, $before, $after, $ip) {
  $db->prepare('INSERT INTO studio_audit (at, actor_id, actor_role, action, entity, entity_id, before_json, after_json, ip) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(array(
      studio_ts(), $actorId, $actorRole, $action, $entity, $entityId,
      $before === null ? null : json_encode($before, JSON_UNESCAPED_UNICODE),
      $after === null ? null : json_encode($after, JSON_UNESCAPED_UNICODE),
      $ip,
    ));
}

/** Отказ в доступе — в журнал не чаще раза в минуту на пользователя. */
function studio_denied($db, $u, $role, $action, $ip) {
  try {
    studio_db($db);
    $st = $db->prepare("SELECT COUNT(*) FROM studio_audit WHERE action = 'denied' AND actor_id = ? AND at > ?");
    $st->execute(array((int)$u['id'], studio_ts(studio_now() - 60)));
    if ((int)$st->fetchColumn()) return;
    studio_audit_write($db, (int)$u['id'], $role, 'denied', 'studio', null, null, array('action' => $action), $ip);
  } catch (Throwable $e) {}
}

/** Только изменённые поля: [было, стало] или null, если изменений нет. */
function studio_diff($old, $new) {
  $b = array();
  $a = array();
  foreach ($new as $k => $v) {
    $was = array_key_exists($k, $old) ? $old[$k] : null;
    if ($was !== $v) { $b[$k] = $was; $a[$k] = $v; }
  }
  return $a ? array($b, $a) : null;
}

/** История записи для карточки: без IP. */
function studio_history($db, $entity, $id) {
  $st = $db->prepare('SELECT a.id, a.at, a.action, a.actor_role, a.before_json, a.after_json, u.name, u.tg_name, u.tg_username
    FROM studio_audit a LEFT JOIN users u ON u.id = a.actor_id WHERE a.entity = ? AND a.entity_id = ? ORDER BY a.id DESC LIMIT 100');
  $st->execute(array($entity, (int)$id));
  return array_map(function ($r) {
    return array(
      'id' => (int)$r['id'], 'at' => $r['at'], 'action' => $r['action'], 'actorRole' => $r['actor_role'],
      'actor' => $r['actor_role'] === 'nikitos' ? 'NikitOS' : studio_user_name($r),
      'before' => $r['before_json'] === null ? null : json_decode($r['before_json'], true),
      'after' => $r['after_json'] === null ? null : json_decode($r['after_json'], true),
    );
  }, $st->fetchAll());
}

// --- Запрос и сессия ---------------------------------------------------------------------------------------

/** Origin и тип тела. null — запрос допустим, иначе [код, текст]. */
function studio_request_guard($method, $origin, $contentType) {
  $originOk = $origin === 'https://nikalimp.ru' || preg_match('~^http://localhost:\d{2,5}$~', $origin);
  if ($method === 'POST') {
    if (!$originOk) return array(403, 'Запрещено');
    if (stripos(trim(explode(';', (string)$contentType)[0]), 'application/json') !== 0) return array(415, 'Нужен JSON');
    return null;
  }
  if ($origin !== '' && !$originOk) return array(403, 'Запрещено');
  return null;
}

/**
 * Простой 12 часов и предел 7 дней. $loginAt — время входа в кабинет.
 * Нет строки — отсчёт от входа: старая cookie не начинает отсчёт заново.
 */
function studio_session_ok($db, $hash, $loginAt, $now = null) {
  studio_db($db);
  if ($now === null) $now = studio_now();
  $st = $db->prepare('SELECT started_at, seen_at FROM studio_sessions WHERE hash = ?');
  $st->execute(array($hash));
  $row = $st->fetch();
  $started = $row ? (int)$row['started_at'] : (int)$loginAt;
  $seen = $row ? (int)$row['seen_at'] : (int)$loginAt;
  if ($now - $seen > STUDIO_IDLE || $now - $started > STUDIO_MAX_SESSION) {
    $db->prepare('DELETE FROM studio_sessions WHERE hash = ?')->execute(array($hash));
    return false;
  }
  $db->prepare('INSERT OR REPLACE INTO studio_sessions (hash, started_at, seen_at) VALUES (?, ?, ?)')->execute(array($hash, $started, $now));
  return true;
}

function studio_session_end($db, $hash) {
  try {
    studio_db($db);
    $db->prepare('DELETE FROM studio_sessions WHERE hash = ?')->execute(array($hash));
  } catch (Throwable $e) {}
}

function studio_rate_ok($db, $userId) {
  $now = studio_now();
  $db->prepare('DELETE FROM studio_hits WHERE ts <= ?')->execute(array($now - 60));
  $st = $db->prepare('SELECT COUNT(*) FROM studio_hits WHERE user_id = ? AND ts > ?');
  $st->execute(array($userId, $now - 60));
  if ((int)$st->fetchColumn() >= STUDIO_RATE) return false;
  $db->prepare('INSERT INTO studio_hits (user_id, ts) VALUES (?, ?)')->execute(array($userId, $now));
  return true;
}

// --- Поля --------------------------------------------------------------------------------------------------

/** Нижний регистр, ё→е: поиск по-русски без учёта регистра. */
function studio_norm($s) {
  return str_replace('ё', 'е', mb_strtolower(trim((string)$s), 'UTF-8'));
}

function studio_text($in, $key, $label, $min, $max, $multiline = false) {
  $v = isset($in[$key]) ? $in[$key] : null;
  if ($v !== null && !is_string($v) && !is_int($v)) throw new StudioError(400, "$label: нужен текст", $key);
  $v = (string)$v;
  $v = $multiline ? preg_replace('/[^\P{C}\n\t]/u', '', $v) : preg_replace('/\s+/u', ' ', preg_replace('/\p{C}/u', ' ', $v));
  $v = trim($v);
  $len = mb_strlen($v, 'UTF-8');
  if ($len < $min) throw new StudioError(400, $min === 1 ? "$label: заполните поле" : "$label: не короче $min символов", $key);
  if ($len > $max) throw new StudioError(400, "$label: не длиннее $max символов", $key);
  return $v === '' ? null : $v;
}

function studio_id($in, $key = 'id', $required = true) {
  $v = isset($in[$key]) ? $in[$key] : null;
  if ($v === null || $v === '') {
    if ($required) throw new StudioError(400, 'Не указан номер записи', $key);
    return null;
  }
  if (!(is_int($v) || (is_string($v) && ctype_digit($v))) || (int)$v <= 0) throw new StudioError(400, 'Неверный номер записи', $key);
  return (int)$v;
}

function studio_amount($in) {
  if (!array_key_exists('amount', $in) || $in['amount'] === null || $in['amount'] === '') return null;
  $v = $in['amount'];
  if (is_string($v)) $v = preg_replace('/[\s\x{00A0}₽]/u', '', $v);
  if (!is_numeric($v) || (float)$v != (int)$v || (int)$v < 0 || (int)$v > 1000000000000) throw new StudioError(400, 'Сумма: целое число рублей от 0', 'amount');
  return (int)$v;
}

function studio_expect_version($row, $in) {
  $v = isset($in['updated_at']) ? (string)$in['updated_at'] : '';
  if ($v === '' || $v !== $row['updated_at']) throw new StudioError(409, 'Запись изменили. Обновите страницу');
}

// --- Чтение ------------------------------------------------------------------------------------------------

function studio_stage($db, $id) {
  $st = $db->prepare('SELECT * FROM studio_stages WHERE id = ?');
  $st->execute(array((int)$id));
  $r = $st->fetch();
  return $r ? $r : null;
}

function studio_first_open($db) {
  return $db->query("SELECT * FROM studio_stages WHERE kind = 'open' AND archived_at IS NULL ORDER BY position, id LIMIT 1")->fetch();
}

/** Запись по id; удалённая — 404 (кроме $withDeleted). */
function studio_row($db, $table, $id, $withDeleted = false) {
  $st = $db->prepare('SELECT * FROM ' . $table . ' WHERE id = ?');
  $st->execute(array((int)$id));
  $r = $st->fetch();
  if (!$r || (!$withDeleted && $r['deleted_at'] !== null)) throw new StudioError(404, 'Запись не найдена');
  return $r;
}

function studio_stage_out($r) {
  return array('id' => (int)$r['id'], 'title' => $r['title'], 'kind' => $r['kind'], 'position' => (int)$r['position'],
    'archived_at' => $r['archived_at'], 'updated_at' => $r['updated_at']);
}

function studio_client_out($r) {
  $out = array();
  foreach (array('name', 'contact', 'telegram', 'site', 'source', 'notes', 'created_at', 'updated_at', 'deleted_at') as $k) $out[$k] = $r[$k];
  $out['id'] = (int)$r['id'];
  if (isset($r['open_deals'])) $out['open_deals'] = (int)$r['open_deals'];
  $out['synced'] = !empty($r['ext_key']);
  $out['ext'] = empty($r['ext_json']) ? null : json_decode($r['ext_json'], true);
  $out['ext_at'] = isset($r['ext_at']) ? $r['ext_at'] : null;
  return $out;
}

function studio_deal_out($r) {
  return array(
    'id' => (int)$r['id'], 'client_id' => (int)$r['client_id'], 'title' => $r['title'], 'stage_id' => (int)$r['stage_id'],
    'stage_at' => $r['stage_at'], 'position' => (int)$r['position'], 'amount' => $r['amount'] === null ? null : (int)$r['amount'],
    'outcome' => $r['outcome'], 'owner_id' => $r['owner_id'] === null ? null : (int)$r['owner_id'],
    'created_at' => $r['created_at'], 'updated_at' => $r['updated_at'], 'closed_at' => $r['closed_at'], 'deleted_at' => $r['deleted_at'],
    'client_name' => isset($r['client_name']) ? $r['client_name'] : null,
    'synced' => !empty($r['ext_key']),
  );
}

function studio_deal_full($db, $id) {
  $st = $db->prepare('SELECT d.*, c.name AS client_name FROM studio_deals d JOIN studio_clients c ON c.id = d.client_id WHERE d.id = ?');
  $st->execute(array((int)$id));
  return studio_deal_out($st->fetch());
}

/** Пересчёт мест в колонке: 0, 1, 2… в порядке $ids. */
function studio_renumber($db, $ids) {
  $st = $db->prepare('UPDATE studio_deals SET position = ? WHERE id = ?');
  foreach (array_values($ids) as $i => $id) $st->execute(array($i, (int)$id));
}

function studio_column_ids($db, $stageId, $exceptId = 0) {
  $st = $db->prepare('SELECT id FROM studio_deals WHERE stage_id = ? AND deleted_at IS NULL AND id != ? ORDER BY position, id');
  $st->execute(array((int)$stageId, (int)$exceptId));
  return array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN));
}

function studio_like($q) {
  return '%' . str_replace(array('\\', '%', '_'), array('\\\\', '\\%', '\\_'), studio_norm($q)) . '%';
}

// --- Действия ----------------------------------------------------------------------------------------------

/** Действие => [метод, минимальная роль]. Ни одно действие не работает с ролями. */
function studio_actions() {
  return array(
    'whoami' => array('GET', 'manager'),
    'board' => array('GET', 'manager'),
    'deal' => array('GET', 'manager'),
    'deal_save' => array('POST', 'manager'),
    'deal_move' => array('POST', 'manager'),
    'deal_delete' => array('POST', 'admin'),
    'deal_restore' => array('POST', 'admin'),
    'clients' => array('GET', 'manager'),
    'client' => array('GET', 'manager'),
    'client_save' => array('POST', 'manager'),
    'client_delete' => array('POST', 'admin'),
    'client_restore' => array('POST', 'admin'),
    'stages' => array('GET', 'manager'),
    'stage_save' => array('POST', 'manager'),
    'stage_reorder' => array('POST', 'manager'),
    'stage_archive' => array('POST', 'manager'),
    'stage_restore' => array('POST', 'manager'),
    'trash' => array('GET', 'admin'),
    'audit' => array('GET', 'admin'),
  );
}

/**
 * Обработка запроса Студии: [код, ответ]. Сессию и паузу проверяет admin.php до вызова.
 * $u — пользователь кабинета или null. Роль — только из файла ролей.
 */
function studio_handle($db, $u, $method, $a, $in, $ip) {
  $actions = studio_actions();
  if (!isset($actions[$a])) return array(404, array('error' => 'Нет такого действия'));
  if ($actions[$a][0] !== $method) return array(405, array('error' => 'Метод не поддерживается'));
  if (!$u) return array(401, array('error' => 'Войдите в кабинет'));
  studio_db($db);
  $role = studio_role($u);
  if ($role === 'client') {
    studio_denied($db, $u, $role, $a, $ip);
    return array(403, array('error' => 'Раздел доступен команде студии'));
  }
  if (!studio_rate_ok($db, (int)$u['id'])) return array(429, array('error' => 'Слишком много запросов. Подождите минуту'));
  if ($actions[$a][1] === 'admin' && $role !== 'admin') {
    studio_denied($db, $u, $role, $a, $ip);
    return array(403, array('error' => 'Действие доступно только администратору'));
  }
  $ctx = array('db' => $db, 'u' => $u, 'uid' => (int)$u['id'], 'role' => $role, 'ip' => $ip, 'in' => is_array($in) ? $in : array());
  $write = $method === 'POST';
  try {
    if ($write) $db->exec('BEGIN IMMEDIATE');
    $res = call_user_func('studio_do_' . $a, $ctx);
    if ($write) $db->exec('COMMIT');
    return array(200, $res);
  } catch (StudioError $e) {
    if ($write) $db->exec('ROLLBACK');
    $body = array('error' => $e->getMessage());
    if ($e->field) $body['field'] = $e->field;
    return array($e->status, $body);
  } catch (Throwable $e) {
    if ($write) { try { $db->exec('ROLLBACK'); } catch (Throwable $x) {} }
    error_log('studio ' . $a . ': ' . $e->getMessage());
    return array(500, array('error' => 'Ошибка сервера. Попробуйте ещё раз'));
  }
}

function studio_log($ctx, $action, $entity, $id, $before, $after) {
  studio_audit_write($ctx['db'], $ctx['uid'], $ctx['role'], $action, $entity, $id, $before, $after, $ctx['ip']);
}

function studio_do_whoami($ctx) {
  return array('role' => $ctx['role'], 'name' => studio_user_name($ctx['u']), 'userId' => $ctx['uid'], 'staff' => studio_staff($ctx['db']));
}

// Сделки

function studio_do_board($ctx) {
  $db = $ctx['db'];
  $stages = array_map('studio_stage_out', $db->query('SELECT * FROM studio_stages WHERE archived_at IS NULL ORDER BY position, id')->fetchAll());
  $sql = "SELECT d.*, c.name AS client_name FROM studio_deals d JOIN studio_clients c ON c.id = d.client_id
    JOIN studio_stages s ON s.id = d.stage_id
    WHERE d.deleted_at IS NULL AND s.archived_at IS NULL AND (s.kind = 'open' OR d.closed_at > ?)";
  $args = array(studio_ts(studio_now() - 90 * 86400));
  $q = isset($ctx['in']['q']) ? trim((string)$ctx['in']['q']) : '';
  if ($q !== '') { $sql .= " AND d.search LIKE ? ESCAPE '\\'"; $args[] = studio_like($q); }
  $st = $db->prepare($sql . ' ORDER BY d.stage_id, d.position, d.id LIMIT 2000');
  $st->execute($args);
  return array('stages' => $stages, 'deals' => array_map('studio_deal_out', $st->fetchAll()), 'staff' => studio_staff($db));
}

function studio_do_deal($ctx) {
  $d = studio_row($ctx['db'], 'studio_deals', studio_id($ctx['in']));
  $c = studio_row($ctx['db'], 'studio_clients', $d['client_id'], true);
  return array('deal' => studio_deal_full($ctx['db'], $d['id']), 'client' => studio_client_out($c), 'history' => studio_history($ctx['db'], 'deal', $d['id']));
}

function studio_deal_fields($ctx) {
  $db = $ctx['db'];
  $in = $ctx['in'];
  $clientId = studio_id($in, 'client_id');
  $st = $db->prepare('SELECT id, name FROM studio_clients WHERE id = ? AND deleted_at IS NULL');
  $st->execute(array($clientId));
  $client = $st->fetch();
  if (!$client) throw new StudioError(400, 'Выберите клиента из списка', 'client_id');
  $owner = studio_id($in, 'owner_id', false);
  if ($owner !== null) {
    $staffIds = array_map(function ($s) { return $s['id']; }, studio_staff($db));
    if (!in_array($owner, $staffIds, true)) throw new StudioError(400, 'Ответственный — только сотрудник студии', 'owner_id');
  }
  $title = studio_text($in, 'title', 'Название', 1, 160);
  return array(
    'client_id' => $clientId, 'title' => $title, 'amount' => studio_amount($in), 'owner_id' => $owner,
    'search' => studio_norm($title . ' ' . $client['name']),
  );
}

function studio_do_deal_save($ctx) {
  $db = $ctx['db'];
  $in = $ctx['in'];
  $now = studio_ts();
  $f = studio_deal_fields($ctx);
  $id = studio_id($in, 'id', false);
  if ($id === null) {
    if (isset($in['stage_id']) && $in['stage_id'] !== null && $in['stage_id'] !== '') {
      $stage = studio_stage($db, studio_id($in, 'stage_id'));
      if (!$stage || $stage['archived_at'] !== null || $stage['kind'] !== 'open') throw new StudioError(400, 'Новая сделка — только на открытом этапе', 'stage_id');
    } else {
      $stage = studio_first_open($db);
      if (!$stage) throw new StudioError(409, 'Нет открытых этапов');
    }
    $pos = count(studio_column_ids($db, $stage['id']));
    $db->prepare('INSERT INTO studio_deals (client_id, title, search, stage_id, stage_at, position, amount, owner_id, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      ->execute(array($f['client_id'], $f['title'], $f['search'], $stage['id'], $now, $pos, $f['amount'], $f['owner_id'], $ctx['uid'], $now, $now));
    $id = (int)$db->lastInsertId();
    studio_log($ctx, 'create', 'deal', $id, null, array('client_id' => $f['client_id'], 'title' => $f['title'], 'amount' => $f['amount'],
      'owner_id' => $f['owner_id'], 'stage_id' => (int)$stage['id']));
    return array('deal' => studio_deal_full($db, $id));
  }
  $row = studio_row($db, 'studio_deals', $id);
  if (isset($in['stage_id']) && $in['stage_id'] !== null && (int)$in['stage_id'] !== (int)$row['stage_id']) {
    throw new StudioError(400, 'Этап меняется переносом на доске', 'stage_id');
  }
  studio_expect_version($row, $in);
  $old = array('client_id' => (int)$row['client_id'], 'title' => $row['title'], 'amount' => $row['amount'] === null ? null : (int)$row['amount'],
    'owner_id' => $row['owner_id'] === null ? null : (int)$row['owner_id']);
  $new = array('client_id' => $f['client_id'], 'title' => $f['title'], 'amount' => $f['amount'], 'owner_id' => $f['owner_id']);
  $diff = studio_diff($old, $new);
  if ($diff) {
    $db->prepare('UPDATE studio_deals SET client_id = ?, title = ?, search = ?, amount = ?, owner_id = ?, updated_at = ? WHERE id = ?')
      ->execute(array($f['client_id'], $f['title'], $f['search'], $f['amount'], $f['owner_id'], $now, $id));
    studio_log($ctx, 'update', 'deal', $id, $diff[0], $diff[1]);
  }
  return array('deal' => studio_deal_full($db, $id));
}

function studio_do_deal_move($ctx) {
  $db = $ctx['db'];
  $in = $ctx['in'];
  $row = studio_row($db, 'studio_deals', studio_id($in));
  $stage = studio_stage($db, studio_id($in, 'stage_id'));
  if (!$stage || $stage['archived_at'] !== null) throw new StudioError(400, 'Этап не найден или в архиве', 'stage_id');
  studio_expect_version($row, $in);
  $pos = isset($in['position']) && is_numeric($in['position']) ? max(0, (int)$in['position']) : 0;
  $now = studio_ts();
  $outcome = null;
  $closedAt = null;
  if ($stage['kind'] === 'closed') {
    $outcome = isset($in['outcome']) ? $in['outcome'] : null;
    if (!in_array($outcome, array('won', 'lost'), true)) throw new StudioError(400, 'Укажите итог: выиграна или проиграна', 'outcome');
    $closedAt = $row['closed_at'] !== null && $row['outcome'] === $outcome ? $row['closed_at'] : $now;
  }
  $stageChanged = (int)$stage['id'] !== (int)$row['stage_id'];
  $stageAt = $stageChanged ? $now : $row['stage_at'];
  $db->prepare('UPDATE studio_deals SET stage_id = ?, stage_at = ?, outcome = ?, closed_at = ?, updated_at = ? WHERE id = ?')
    ->execute(array($stage['id'], $stageAt, $outcome, $closedAt, $now, $row['id']));
  $ids = studio_column_ids($db, $stage['id'], $row['id']);
  array_splice($ids, min($pos, count($ids)), 0, array((int)$row['id']));
  studio_renumber($db, $ids);
  if ($stageChanged) studio_renumber($db, studio_column_ids($db, $row['stage_id']));
  $diff = studio_diff(
    array('stage_id' => (int)$row['stage_id'], 'position' => (int)$row['position'], 'outcome' => $row['outcome']),
    array('stage_id' => (int)$stage['id'], 'position' => array_search((int)$row['id'], $ids, true), 'outcome' => $outcome)
  );
  if ($diff) studio_log($ctx, 'move', 'deal', (int)$row['id'], $diff[0], $diff[1]);
  return array('deal' => studio_deal_full($db, $row['id']));
}

function studio_do_deal_delete($ctx) {
  $db = $ctx['db'];
  $row = studio_row($db, 'studio_deals', studio_id($ctx['in']));
  $now = studio_ts();
  $db->prepare('UPDATE studio_deals SET deleted_at = ?, deleted_with = NULL, updated_at = ? WHERE id = ?')->execute(array($now, $now, $row['id']));
  studio_renumber($db, studio_column_ids($db, $row['stage_id']));
  studio_log($ctx, 'delete', 'deal', (int)$row['id'], null, array('deleted_at' => $now));
  return array('ok' => true);
}

function studio_do_deal_restore($ctx) {
  $db = $ctx['db'];
  $row = studio_row($db, 'studio_deals', studio_id($ctx['in']), true);
  if ($row['deleted_at'] === null) return array('deal' => studio_deal_full($db, $row['id']));
  $client = studio_row($db, 'studio_clients', $row['client_id'], true);
  if ($client['deleted_at'] !== null) throw new StudioError(409, 'Сначала верните клиента');
  $stage = studio_stage($db, $row['stage_id']);
  $after = array('deleted_at' => null);
  if (!$stage || $stage['archived_at'] !== null) {
    $stage = studio_first_open($db);
    if (!$stage) throw new StudioError(409, 'Нет открытых этапов');
    $after['stage_id'] = (int)$stage['id'];
  }
  $now = studio_ts();
  $outcome = $stage['kind'] === 'closed' ? $row['outcome'] : null;
  $db->prepare('UPDATE studio_deals SET deleted_at = NULL, deleted_with = NULL, stage_id = ?, outcome = ?, closed_at = ?, stage_at = ?, position = ?, updated_at = ? WHERE id = ?')
    ->execute(array($stage['id'], $outcome, $outcome ? $row['closed_at'] : null, (int)$stage['id'] === (int)$row['stage_id'] ? $row['stage_at'] : $now,
      count(studio_column_ids($db, $stage['id'], $row['id'])), $now, $row['id']));
  studio_log($ctx, 'restore', 'deal', (int)$row['id'], array('deleted_at' => $row['deleted_at']), $after);
  return array('deal' => studio_deal_full($db, $row['id']));
}

// Клиенты

function studio_client_fields($in) {
  $tg = studio_text($in, 'telegram', 'Telegram', 0, 33);
  if ($tg !== null) {
    $tg = ltrim($tg, '@');
    if (!preg_match('/^[A-Za-z0-9_]{3,32}$/', $tg)) throw new StudioError(400, 'Telegram: латиница, цифры и _, от 3 до 32 символов', 'telegram');
  }
  $site = studio_text($in, 'site', 'Сайт', 0, 200);
  if ($site !== null) {
    $site = strtolower(preg_replace('~^https?://~i', '', $site));
    $site = rtrim(preg_replace('~^www\.~', '', $site), '/');
  }
  $f = array(
    'name' => studio_text($in, 'name', 'Имя', 1, 120),
    'contact' => studio_text($in, 'contact', 'Контакт', 0, 200),
    'telegram' => $tg,
    'site' => $site,
    'source' => studio_text($in, 'source', 'Источник', 0, 60),
    'notes' => studio_text($in, 'notes', 'Заметки', 0, 4000, true),
  );
  return $f;
}

function studio_client_search($f) {
  return studio_norm($f['name'] . ' ' . $f['telegram'] . ' ' . $f['site']);
}

function studio_do_clients($ctx) {
  $db = $ctx['db'];
  $in = $ctx['in'];
  $page = isset($in['page']) && is_numeric($in['page']) ? max(1, (int)$in['page']) : 1;
  $order = isset($in['sort']) && $in['sort'] === 'name' ? 'c.name COLLATE NOCASE, c.id' : 'c.updated_at DESC, c.id DESC';
  $where = 'c.deleted_at IS NULL';
  $args = array();
  $q = isset($in['q']) ? trim((string)$in['q']) : '';
  if ($q !== '') { $where .= " AND c.search LIKE ? ESCAPE '\\'"; $args[] = studio_like($q); }
  $st = $db->prepare("SELECT COUNT(*) FROM studio_clients c WHERE $where");
  $st->execute($args);
  $total = (int)$st->fetchColumn();
  $st = $db->prepare("SELECT c.*, (SELECT COUNT(*) FROM studio_deals d JOIN studio_stages s ON s.id = d.stage_id
      WHERE d.client_id = c.id AND d.deleted_at IS NULL AND s.kind = 'open') AS open_deals
    FROM studio_clients c WHERE $where ORDER BY $order LIMIT " . STUDIO_PAGE . ' OFFSET ' . (($page - 1) * STUDIO_PAGE));
  $st->execute($args);
  return array('total' => $total, 'page' => $page, 'pageSize' => STUDIO_PAGE, 'clients' => array_map('studio_client_out', $st->fetchAll()));
}

function studio_do_client($ctx) {
  $db = $ctx['db'];
  $c = studio_row($db, 'studio_clients', studio_id($ctx['in']));
  $st = $db->prepare('SELECT d.*, c.name AS client_name FROM studio_deals d JOIN studio_clients c ON c.id = d.client_id WHERE d.client_id = ? AND d.deleted_at IS NULL ORDER BY d.updated_at DESC');
  $st->execute(array($c['id']));
  return array('client' => studio_client_out($c), 'deals' => array_map('studio_deal_out', $st->fetchAll()), 'history' => studio_history($db, 'client', $c['id']));
}

function studio_do_client_save($ctx) {
  $db = $ctx['db'];
  $in = $ctx['in'];
  $f = studio_client_fields($in);
  $now = studio_ts();
  $id = studio_id($in, 'id', false);
  if ($id === null) {
    $db->prepare('INSERT INTO studio_clients (name, contact, telegram, site, source, notes, search, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      ->execute(array($f['name'], $f['contact'], $f['telegram'], $f['site'], $f['source'], $f['notes'], studio_client_search($f), $ctx['uid'], $now, $now));
    $id = (int)$db->lastInsertId();
    studio_log($ctx, 'create', 'client', $id, null, $f);
  } else {
    $row = studio_row($db, 'studio_clients', $id);
    studio_expect_version($row, $in);
    $old = array();
    foreach (array_keys($f) as $k) $old[$k] = $row[$k];
    $diff = studio_diff($old, $f);
    if ($diff) {
      $db->prepare('UPDATE studio_clients SET name = ?, contact = ?, telegram = ?, site = ?, source = ?, notes = ?, search = ?, updated_at = ? WHERE id = ?')
        ->execute(array($f['name'], $f['contact'], $f['telegram'], $f['site'], $f['source'], $f['notes'], studio_client_search($f), $now, $id));
      if ($f['name'] !== $row['name']) {
        $st = $db->prepare('SELECT id, title FROM studio_deals WHERE client_id = ?');
        $st->execute(array($id));
        $up = $db->prepare('UPDATE studio_deals SET search = ? WHERE id = ?');
        foreach ($st->fetchAll() as $d) $up->execute(array(studio_norm($d['title'] . ' ' . $f['name']), $d['id']));
      }
      studio_log($ctx, 'update', 'client', $id, $diff[0], $diff[1]);
    }
  }
  return array('client' => studio_client_out(studio_row($db, 'studio_clients', $id)));
}

function studio_do_client_delete($ctx) {
  $db = $ctx['db'];
  $row = studio_row($db, 'studio_clients', studio_id($ctx['in']));
  $now = studio_ts();
  $st = $db->prepare('SELECT id, stage_id FROM studio_deals WHERE client_id = ? AND deleted_at IS NULL');
  $st->execute(array($row['id']));
  $deals = $st->fetchAll();
  $db->prepare('UPDATE studio_clients SET deleted_at = ?, updated_at = ? WHERE id = ?')->execute(array($now, $now, $row['id']));
  $db->prepare('UPDATE studio_deals SET deleted_at = ?, deleted_with = ?, updated_at = ? WHERE client_id = ? AND deleted_at IS NULL')->execute(array($now, $row['id'], $now, $row['id']));
  $stages = array();
  foreach ($deals as $d) {
    $stages[(int)$d['stage_id']] = true;
    studio_log($ctx, 'delete', 'deal', (int)$d['id'], null, array('deleted_at' => $now, 'with_client' => (int)$row['id']));
  }
  foreach (array_keys($stages) as $sid) studio_renumber($db, studio_column_ids($db, $sid));
  studio_log($ctx, 'delete', 'client', (int)$row['id'], null, array('deleted_at' => $now));
  return array('ok' => true);
}

function studio_do_client_restore($ctx) {
  $db = $ctx['db'];
  $row = studio_row($db, 'studio_clients', studio_id($ctx['in']), true);
  if ($row['deleted_at'] === null) return array('client' => studio_client_out($row));
  $now = studio_ts();
  $db->prepare('UPDATE studio_clients SET deleted_at = NULL, updated_at = ? WHERE id = ?')->execute(array($now, $row['id']));
  studio_log($ctx, 'restore', 'client', (int)$row['id'], array('deleted_at' => $row['deleted_at']), array('deleted_at' => null));
  // Вернуть сделки, удалённые вместе с клиентом (метка deleted_with)
  $st = $db->prepare('SELECT id FROM studio_deals WHERE client_id = ? AND deleted_at IS NOT NULL AND deleted_with = ?');
  $st->execute(array($row['id'], $row['id']));
  foreach ($st->fetchAll(PDO::FETCH_COLUMN) as $dealId) {
    $sub = $ctx;
    $sub['in'] = array('id' => (int)$dealId);
    studio_do_deal_restore($sub);
  }
  return array('client' => studio_client_out(studio_row($db, 'studio_clients', $row['id'])));
}

// Этапы

function studio_do_stages($ctx) {
  $rows = $ctx['db']->query("SELECT s.*, (SELECT COUNT(*) FROM studio_deals d WHERE d.stage_id = s.id AND d.deleted_at IS NULL
      AND (s.kind = 'open' OR d.outcome IS NULL)) AS deals
    FROM studio_stages s ORDER BY s.archived_at IS NOT NULL, s.position, s.id")->fetchAll();
  return array('stages' => array_map(function ($r) {
    $o = studio_stage_out($r);
    $o['deals'] = (int)$r['deals'];
    return $o;
  }, $rows));
}

function studio_do_stage_save($ctx) {
  $db = $ctx['db'];
  $in = $ctx['in'];
  $title = studio_text($in, 'title', 'Название этапа', 1, 40);
  $now = studio_ts();
  $id = studio_id($in, 'id', false);
  if ($id === null) {
    $pos = (int)$db->query('SELECT COALESCE(MAX(position), -1) + 1 FROM studio_stages WHERE archived_at IS NULL')->fetchColumn();
    // Новый этап встаёт перед «Закрыта»
    $closed = $db->query("SELECT id, position FROM studio_stages WHERE kind = 'closed' AND archived_at IS NULL")->fetch();
    if ($closed) {
      $pos = (int)$closed['position'];
      $db->prepare('UPDATE studio_stages SET position = position + 1 WHERE archived_at IS NULL AND position >= ?')->execute(array($pos));
    }
    $db->prepare("INSERT INTO studio_stages (title, kind, position, created_at, updated_at) VALUES (?, 'open', ?, ?, ?)")->execute(array($title, $pos, $now, $now));
    $id = (int)$db->lastInsertId();
    studio_log($ctx, 'create', 'stage', $id, null, array('title' => $title));
  } else {
    $row = studio_stage($db, $id);
    if (!$row) throw new StudioError(404, 'Этап не найден');
    studio_expect_version($row, $in);
    if ($row['title'] !== $title) {
      $db->prepare('UPDATE studio_stages SET title = ?, updated_at = ? WHERE id = ?')->execute(array($title, $now, $id));
      studio_log($ctx, 'update', 'stage', $id, array('title' => $row['title']), array('title' => $title));
    }
  }
  return array('stage' => studio_stage_out(studio_stage($db, $id)));
}

function studio_do_stage_reorder($ctx) {
  $db = $ctx['db'];
  $ids = isset($ctx['in']['ids']) && is_array($ctx['in']['ids']) ? array_map('intval', $ctx['in']['ids']) : array();
  $current = array_map('intval', $db->query('SELECT id FROM studio_stages WHERE archived_at IS NULL ORDER BY position, id')->fetchAll(PDO::FETCH_COLUMN));
  $sorted = $ids;
  sort($sorted);
  $cur = $current;
  sort($cur);
  if ($sorted !== $cur) throw new StudioError(400, 'Передайте все этапы не в архиве', 'ids');
  if ($ids === $current) return studio_do_stages($ctx);
  $st = $db->prepare('UPDATE studio_stages SET position = ?, updated_at = ? WHERE id = ?');
  $now = studio_ts();
  foreach ($ids as $i => $id) $st->execute(array($i, $now, $id));
  studio_log($ctx, 'update', 'stage', null, array('order' => $current), array('order' => $ids));
  return studio_do_stages($ctx);
}

function studio_do_stage_archive($ctx) {
  $db = $ctx['db'];
  $row = studio_stage($db, studio_id($ctx['in']));
  if (!$row) throw new StudioError(404, 'Этап не найден');
  if ($row['archived_at'] !== null) return array('stage' => studio_stage_out($row));
  if ($row['kind'] === 'closed') throw new StudioError(409, 'Этап для закрытых сделок нельзя убрать в архив');
  $st = $db->prepare('SELECT COUNT(*) FROM studio_deals WHERE stage_id = ? AND deleted_at IS NULL');
  $st->execute(array($row['id']));
  if ((int)$st->fetchColumn()) throw new StudioError(409, 'Сначала перенесите сделки с этого этапа');
  $open = (int)$db->query("SELECT COUNT(*) FROM studio_stages WHERE kind = 'open' AND archived_at IS NULL")->fetchColumn();
  if ($open <= 1) throw new StudioError(409, 'Нужен хотя бы один открытый этап');
  $now = studio_ts();
  $db->prepare('UPDATE studio_stages SET archived_at = ?, updated_at = ? WHERE id = ?')->execute(array($now, $now, $row['id']));
  $ids = array_map('intval', $db->query('SELECT id FROM studio_stages WHERE archived_at IS NULL ORDER BY position, id')->fetchAll(PDO::FETCH_COLUMN));
  $up = $db->prepare('UPDATE studio_stages SET position = ? WHERE id = ?');
  foreach ($ids as $i => $id) $up->execute(array($i, $id));
  studio_log($ctx, 'delete', 'stage', (int)$row['id'], null, array('archived_at' => $now));
  return array('stage' => studio_stage_out(studio_stage($db, $row['id'])));
}

function studio_do_stage_restore($ctx) {
  $db = $ctx['db'];
  $row = studio_stage($db, studio_id($ctx['in']));
  if (!$row) throw new StudioError(404, 'Этап не найден');
  if ($row['archived_at'] === null) return array('stage' => studio_stage_out($row));
  $closed = $db->query("SELECT position FROM studio_stages WHERE kind = 'closed' AND archived_at IS NULL")->fetchColumn();
  $pos = $closed === false ? (int)$db->query('SELECT COALESCE(MAX(position), -1) + 1 FROM studio_stages WHERE archived_at IS NULL')->fetchColumn() : (int)$closed;
  $db->prepare('UPDATE studio_stages SET position = position + 1 WHERE archived_at IS NULL AND position >= ?')->execute(array($pos));
  $now = studio_ts();
  $db->prepare('UPDATE studio_stages SET archived_at = NULL, position = ?, updated_at = ? WHERE id = ?')->execute(array($pos, $now, $row['id']));
  studio_log($ctx, 'restore', 'stage', (int)$row['id'], array('archived_at' => $row['archived_at']), array('archived_at' => null));
  return array('stage' => studio_stage_out(studio_stage($db, $row['id'])));
}

// Корзина и журнал (admin)

function studio_do_trash($ctx) {
  $db = $ctx['db'];
  $clients = $db->query('SELECT * FROM studio_clients WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC LIMIT 500')->fetchAll();
  $deals = $db->query('SELECT d.*, c.name AS client_name FROM studio_deals d JOIN studio_clients c ON c.id = d.client_id WHERE d.deleted_at IS NOT NULL ORDER BY d.deleted_at DESC LIMIT 500')->fetchAll();
  return array('clients' => array_map('studio_client_out', $clients), 'deals' => array_map('studio_deal_out', $deals));
}

function studio_do_audit($ctx) {
  $db = $ctx['db'];
  $in = $ctx['in'];
  $where = array('1 = 1');
  $args = array();
  if (!empty($in['entity']) && in_array($in['entity'], array('client', 'deal', 'stage', 'roles', 'studio'), true)) { $where[] = 'a.entity = ?'; $args[] = $in['entity']; }
  if (!empty($in['action']) && preg_match('/^[a-z_]{1,20}$/', (string)$in['action'])) { $where[] = 'a.action = ?'; $args[] = $in['action']; }
  if (!empty($in['actor']) && is_numeric($in['actor'])) { $where[] = 'a.actor_id = ?'; $args[] = (int)$in['actor']; }
  if (!empty($in['entity_id']) && is_numeric($in['entity_id'])) { $where[] = 'a.entity_id = ?'; $args[] = (int)$in['entity_id']; }
  $page = isset($in['page']) && is_numeric($in['page']) ? max(1, (int)$in['page']) : 1;
  $w = implode(' AND ', $where);
  $st = $db->prepare("SELECT COUNT(*) FROM studio_audit a WHERE $w");
  $st->execute($args);
  $total = (int)$st->fetchColumn();
  $st = $db->prepare("SELECT a.*, u.name, u.tg_name, u.tg_username FROM studio_audit a LEFT JOIN users u ON u.id = a.actor_id WHERE $w
    ORDER BY a.id DESC LIMIT " . STUDIO_AUDIT_PAGE . ' OFFSET ' . (($page - 1) * STUDIO_AUDIT_PAGE));
  $st->execute($args);
  $rows = array_map(function ($r) {
    return array(
      'id' => (int)$r['id'], 'at' => $r['at'], 'actor_id' => $r['actor_id'] === null ? null : (int)$r['actor_id'],
      'actor' => $r['actor_id'] === null ? ($r['actor_role'] === 'nikitos' ? 'NikitOS' : 'Система') : studio_user_name($r),
      'actor_role' => $r['actor_role'], 'action' => $r['action'], 'entity' => $r['entity'],
      'entity_id' => $r['entity_id'] === null ? null : (int)$r['entity_id'],
      'before' => $r['before_json'] === null ? null : json_decode($r['before_json'], true),
      'after' => $r['after_json'] === null ? null : json_decode($r['after_json'], true),
      'ip' => $r['ip'],
    );
  }, $st->fetchAll());
  return array('total' => $total, 'page' => $page, 'pageSize' => STUDIO_AUDIT_PAGE, 'rows' => $rows);
}

// --- Знания из NikitOS (§10.3) -----------------------------------------------------------------------------
// Плагин NikitOS по SSH вызывает studio_sync_import() из PHP CLI. HTTP-действия для импорта нет.
// Данные идут в одну сторону: vault → Студия. Поле меняется, только если оно изменилось в vault
// с прошлой выгрузки. Поэтому правки Алёны живут, пока Ник не изменит то же поле в NikitOS.

/** Этап NikitOS (0–11) → название этапа доски. */
function studio_ext_stage_title($n) {
  $map = array(0 => 'Лид', 1 => 'Квалификация', 2 => 'КП', 3 => 'КП', 4 => 'Производство', 5 => 'Производство', 6 => 'Производство',
    7 => 'Производство', 8 => 'Сдача', 9 => 'Сдача', 10 => 'Допродажа');
  return isset($map[$n]) ? $map[$n] : null; // 11 (архив) — этап closed
}

/** Этап доски для этапа NikitOS: по названию, иначе первый открытый. Архив — этап closed. */
function studio_ext_stage($db, $n) {
  if ($n === 11) return $db->query("SELECT * FROM studio_stages WHERE kind = 'closed' AND archived_at IS NULL LIMIT 1")->fetch() ?: null;
  $title = studio_ext_stage_title($n);
  if ($title !== null) {
    $st = $db->prepare("SELECT * FROM studio_stages WHERE kind = 'open' AND archived_at IS NULL AND title = ? ORDER BY position LIMIT 1");
    $st->execute(array($title));
    $r = $st->fetch();
    if ($r) return $r;
  }
  return studio_first_open($db) ?: null;
}

function studio_ext_str($v, $max) {
  if (!is_string($v) && !is_int($v) && !is_float($v)) return null;
  $v = trim(preg_replace('/\s+/u', ' ', preg_replace('/\p{C}/u', ' ', (string)$v)));
  return $v === '' ? null : mb_substr($v, 0, $max, 'UTF-8');
}
function studio_ext_num($v) { return is_int($v) || is_float($v) ? $v + 0 : null; }

/** Снимок знаний только из известных полей: лишнее отбрасывается, длина ограничена. */
function studio_ext_clean($c) {
  $num = function ($a, $keys) {
    if (!is_array($a)) return null;
    $o = array();
    foreach ($keys as $k) $o[$k] = isset($a[$k]) ? studio_ext_num($a[$k]) : null;
    return $o;
  };
  $people = array();
  if (isset($c['people']) && is_array($c['people'])) {
    foreach (array_slice($c['people'], 0, 10) as $p) {
      $name = is_array($p) ? studio_ext_str(isset($p['name']) ? $p['name'] : null, 120) : null;
      if ($name === null) continue;
      $tg = studio_ext_str(isset($p['telegram']) ? $p['telegram'] : null, 33);
      $tg = $tg !== null && preg_match('/^@?([A-Za-z0-9_]{3,32})$/', $tg, $m) ? $m[1] : null;
      $people[] = array('name' => $name, 'telegram' => $tg);
    }
  }
  $seo = array();
  foreach (array('google', 'yandex') as $k) {
    $s = isset($c['seo'][$k]) && is_array($c['seo'][$k]) ? $c['seo'][$k] : null;
    $seo[$k] = $s ? array(
      'clicks' => studio_ext_num(isset($s['clicks']) ? $s['clicks'] : null),
      'impressions' => studio_ext_num(isset($s['impressions']) ? $s['impressions'] : null),
      'position' => studio_ext_num(isset($s['position']) ? $s['position'] : null),
      'prevClicks' => studio_ext_num(isset($s['prevClicks']) ? $s['prevClicks'] : null),
      'sqi' => studio_ext_num(isset($s['sqi']) ? $s['sqi'] : null),
    ) : null;
  }
  $seo['aiClicks'] = studio_ext_num(isset($c['seo']['aiClicks']) ? $c['seo']['aiClicks'] : null);
  $geo = isset($c['geo']) && is_array($c['geo']) ? array(
    'date' => studio_ext_str(isset($c['geo']['date']) ? $c['geo']['date'] : null, 10),
    'share' => studio_ext_num(isset($c['geo']['share']) ? $c['geo']['share'] : null),
  ) : null;
  $factory = null;
  if (isset($c['factory']) && is_array($c['factory'])) {
    $f = $c['factory'];
    $factory = $num($f, array('published7', 'ready', 'failed'));
    $factory['next'] = isset($f['next']) && is_array($f['next']) ? array(
      'date' => studio_ext_str(isset($f['next']['date']) ? $f['next']['date'] : null, 10),
      'title' => studio_ext_str(isset($f['next']['title']) ? $f['next']['title'] : null, 200),
    ) : null;
  }
  $stageN = isset($c['stage']['n']) && is_int($c['stage']['n']) && $c['stage']['n'] >= 0 && $c['stage']['n'] <= 11 ? $c['stage']['n'] : null;
  return array(
    'name' => studio_ext_str(isset($c['name']) ? $c['name'] : null, 120),
    'site' => studio_ext_str(isset($c['site']) ? $c['site'] : null, 200),
    'kind' => studio_ext_str(isset($c['kind']) ? $c['kind'] : null, 20),
    'summary' => studio_ext_str(isset($c['summary']) ? $c['summary'] : null, 800),
    'stage' => array('n' => $stageN, 'title' => studio_ext_str(isset($c['stage']['title']) ? $c['stage']['title'] : null, 80),
      'since' => studio_ext_str(isset($c['stage']['since']) ? $c['stage']['since'] : null, 10),
      'note' => studio_ext_str(isset($c['stage']['note']) ? $c['stage']['note'] : null, 300)),
    'people' => $people,
    'money' => $num(isset($c['money']) ? $c['money'] : null, array('received', 'waiting')),
    'tasks' => $num(isset($c['tasks']) ? $c['tasks'] : null, array('open', 'overdue')),
    'seo' => $seo,
    'geo' => $geo,
    'factory' => $factory,
    'deal' => array(
      'title' => studio_ext_str(isset($c['deal']['title']) ? $c['deal']['title'] : null, 160),
      'amount' => isset($c['deal']['amount']) && is_int($c['deal']['amount']) && $c['deal']['amount'] > 0 ? $c['deal']['amount'] : null,
    ),
  );
}

/** Сайт в виде, как в форме клиента: без схемы, www и косой черты. */
function studio_ext_site($s) {
  if ($s === null) return null;
  $s = strtolower(preg_replace('~^https?://~i', '', $s));
  $s = rtrim(preg_replace('~^www\.~', '', $s), '/');
  return $s === '' ? null : $s;
}

/**
 * Импорт клиентов из NikitOS: [{key, name, site, kind, summary, stage{n,title,since,note}, people, money, tasks, seo, geo, factory, deal{title,amount}}].
 * Одна транзакция. Возвращает счётчики. Клиента или сделку в корзине импорт не трогает.
 */
function studio_sync_import($db, $payload) {
  studio_db($db);
  if (!is_array($payload) || !isset($payload['v']) || $payload['v'] !== 1 || !isset($payload['clients']) || !is_array($payload['clients'])) {
    throw new StudioError(400, 'Неверный формат выгрузки');
  }
  if (count($payload['clients']) > 500) throw new StudioError(400, 'Слишком много клиентов в выгрузке');
  $now = studio_ts();
  $n = array('clients_created' => 0, 'clients_linked' => 0, 'clients_updated' => 0, 'deals_created' => 0, 'deals_moved' => 0, 'deals_updated' => 0, 'skipped' => 0);
  $log = function ($action, $entity, $id, $before, $after) use ($db) {
    studio_audit_write($db, null, 'nikitos', $action, $entity, $id, $before, $after, null);
  };
  $db->exec('BEGIN IMMEDIATE');
  try {
    foreach ($payload['clients'] as $raw) {
      $key = is_array($raw) && isset($raw['key']) && is_string($raw['key']) ? trim($raw['key']) : '';
      if (!preg_match('/^[\p{L}\p{N} _.:\-]{1,140}$/u', $key)) { $n['skipped']++; continue; }
      $x = studio_ext_clean($raw);
      if ($x['name'] === null) { $n['skipped']++; continue; }
      $site = studio_ext_site($x['site']);
      $ck = 'nikitos:' . $key;

      // Клиент: по ключу, иначе ручной клиент с тем же сайтом, иначе новый
      $st = $db->prepare('SELECT * FROM studio_clients WHERE ext_key = ?');
      $st->execute(array($ck));
      $c = $st->fetch();
      if (!$c && $site !== null) {
        $st = $db->prepare('SELECT * FROM studio_clients WHERE ext_key IS NULL AND deleted_at IS NULL AND site = ? ORDER BY id LIMIT 1');
        $st->execute(array($site));
        $c = $st->fetch();
        if ($c) {
          $db->prepare('UPDATE studio_clients SET ext_key = ? WHERE id = ?')->execute(array($ck, $c['id']));
          $log('update', 'client', (int)$c['id'], array('ext_key' => null), array('ext_key' => $ck));
          $c['ext_key'] = $ck;
          $n['clients_linked']++;
        }
      }
      if ($c && $c['deleted_at'] !== null) { $n['skipped']++; continue; }
      $prev = $c && !empty($c['ext_json']) ? json_decode($c['ext_json'], true) : null;
      $json = json_encode($x, JSON_UNESCAPED_UNICODE);
      if (!$c) {
        $tg = null;
        foreach ($x['people'] as $p) if ($p['telegram'] !== null) { $tg = $p['telegram']; break; }
        $f = array('name' => $x['name'], 'contact' => null, 'telegram' => $tg, 'site' => $site, 'source' => 'NikitOS', 'notes' => null);
        $db->prepare('INSERT INTO studio_clients (name, contact, telegram, site, source, notes, search, created_by, created_at, updated_at, ext_key, ext_json, ext_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)')
          ->execute(array($f['name'], null, $tg, $site, 'NikitOS', null, studio_client_search($f), $now, $now, $ck, $json, $now));
        $cid = (int)$db->lastInsertId();
        $log('create', 'client', $cid, null, $f);
        $n['clients_created']++;
      } else {
        $cid = (int)$c['id'];
        $set = array();
        if ($prev === null || $prev['name'] !== $x['name']) { if ($c['name'] !== $x['name']) $set['name'] = $x['name']; }
        if ($prev === null || studio_ext_site($prev['site']) !== $site) { if ($site !== null && $c['site'] !== $site) $set['site'] = $site; }
        if ($set) {
          $old = array();
          foreach ($set as $k => $v) $old[$k] = $c[$k];
          $f = array_merge($c, $set);
          $db->prepare('UPDATE studio_clients SET name = ?, site = ?, search = ?, updated_at = ? WHERE id = ?')
            ->execute(array($f['name'], $f['site'], studio_client_search($f), $now, $cid));
          if (isset($set['name'])) {
            $sd = $db->prepare('SELECT id, title FROM studio_deals WHERE client_id = ?');
            $sd->execute(array($cid));
            $up = $db->prepare('UPDATE studio_deals SET search = ? WHERE id = ?');
            foreach ($sd->fetchAll() as $d) $up->execute(array(studio_norm($d['title'] . ' ' . $f['name']), $d['id']));
          }
          $log('update', 'client', $cid, $old, $set);
          $n['clients_updated']++;
        }
        // Снимок знаний обновляется без записи в журнал: это цифры, а не правка карточки
        $db->prepare('UPDATE studio_clients SET ext_json = ?, ext_at = ? WHERE id = ?')->execute(array($json, $now, $cid));
      }

      // Сделка проекта: одна на клиента NikitOS
      if ($x['stage']['n'] === null) continue;
      $stage = studio_ext_stage($db, $x['stage']['n']);
      if (!$stage) continue;
      $title = $x['deal']['title'] !== null ? $x['deal']['title'] : $x['name'];
      $amount = $x['deal']['amount'];
      $dext = json_encode(array('stage' => $x['stage']['n'], 'title' => $title, 'amount' => $amount), JSON_UNESCAPED_UNICODE);
      $st = $db->prepare('SELECT * FROM studio_deals WHERE ext_key = ?');
      $st->execute(array($ck));
      $d = $st->fetch();
      if ($d && $d['deleted_at'] !== null) continue;
      $closed = $stage['kind'] === 'closed';
      if (!$d) {
        $pos = count(studio_column_ids($db, $stage['id']));
        $db->prepare('INSERT INTO studio_deals (client_id, title, search, stage_id, stage_at, position, amount, outcome, owner_id, created_by, created_at, updated_at, closed_at, ext_key, ext_json)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, ?, ?, ?, ?, ?)')
          ->execute(array($cid, $title, studio_norm($title . ' ' . $x['name']), $stage['id'], $now, $pos, $amount, $closed ? 'won' : null, $now, $now, $closed ? $now : null, $ck, $dext));
        $did = (int)$db->lastInsertId();
        $log('create', 'deal', $did, null, array('client_id' => $cid, 'title' => $title, 'amount' => $amount, 'stage_id' => (int)$stage['id']));
        $n['deals_created']++;
        continue;
      }
      $did = (int)$d['id'];
      $dprev = !empty($d['ext_json']) ? json_decode($d['ext_json'], true) : array();
      $upd = array();
      if (!array_key_exists('title', $dprev) || $dprev['title'] !== $title) { if ($d['title'] !== $title) $upd['title'] = $title; }
      if (!array_key_exists('amount', $dprev) || $dprev['amount'] !== $amount) { if ($d['amount'] === null ? $amount !== null : (int)$d['amount'] !== $amount) $upd['amount'] = $amount; }
      if ($upd) {
        $t = isset($upd['title']) ? $upd['title'] : $d['title'];
        $a = array_key_exists('amount', $upd) ? $upd['amount'] : $d['amount'];
        $db->prepare('UPDATE studio_deals SET title = ?, search = ?, amount = ?, updated_at = ? WHERE id = ?')
          ->execute(array($t, studio_norm($t . ' ' . $x['name']), $a, $now, $did));
        $old = array();
        foreach ($upd as $k => $v) $old[$k] = $k === 'amount' && $d[$k] !== null ? (int)$d[$k] : $d[$k];
        $log('update', 'deal', $did, $old, $upd);
        $n['deals_updated']++;
      }
      // Этап меняется, только если его сменили в NikitOS
      $wasN = array_key_exists('stage', $dprev) ? $dprev['stage'] : null;
      if ($wasN !== $x['stage']['n'] && (int)$stage['id'] !== (int)$d['stage_id']) {
        $outcome = $closed ? 'won' : null;
        $db->prepare('UPDATE studio_deals SET stage_id = ?, stage_at = ?, outcome = ?, closed_at = ?, updated_at = ? WHERE id = ?')
          ->execute(array($stage['id'], $now, $outcome, $closed ? $now : null, $now, $did));
        $ids = studio_column_ids($db, $stage['id'], $did);
        $ids[] = $did;
        studio_renumber($db, $ids);
        studio_renumber($db, studio_column_ids($db, $d['stage_id']));
        $log('move', 'deal', $did, array('stage_id' => (int)$d['stage_id'], 'outcome' => $d['outcome']), array('stage_id' => (int)$stage['id'], 'outcome' => $outcome));
        $n['deals_moved']++;
      }
      $db->prepare('UPDATE studio_deals SET ext_json = ? WHERE id = ?')->execute(array($dext, $did));
    }
    $db->exec('COMMIT');
  } catch (Throwable $e) {
    $db->exec('ROLLBACK');
    throw $e;
  }
  return $n;
}
