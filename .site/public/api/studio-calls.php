<?php
// Внутренние функции раздела «Записи звонков» (схема 7). Доступ из HTTP только через studio_handle.
if (!defined('STUDIO_SCHEMA')) { http_response_code(404); exit; }

function studio_calls_schema($db) {
  $db->exec("CREATE TABLE IF NOT EXISTS studio_calls (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ext_id TEXT UNIQUE,
    title TEXT NOT NULL,
    call_date TEXT NOT NULL,
    duration_sec INTEGER,
    source TEXT NOT NULL DEFAULT 'local',
    recording_url TEXT,
    participants TEXT,
    summary TEXT NOT NULL DEFAULT '',
    transcript TEXT NOT NULL DEFAULT '',
    client_id INTEGER REFERENCES studio_clients(id),
    deal_id INTEGER REFERENCES studio_deals(id),
    created_by INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT
  )");
  $db->exec('CREATE INDEX IF NOT EXISTS studio_calls_date ON studio_calls(deleted_at, call_date, id)');
  $db->exec("CREATE TABLE IF NOT EXISTS studio_call_tasks (
    call_id INTEGER NOT NULL REFERENCES studio_calls(id),
    task_id INTEGER NOT NULL REFERENCES studio_tasks(id),
    PRIMARY KEY (call_id, task_id)
  )");
}

function studio_calls_url($in, $key) {
  $v = isset($in[$key]) ? trim((string)$in[$key]) : '';
  if ($v === '') return null;
  if (mb_strlen($v, 'UTF-8') > 500 || !preg_match('#^https?://[^\s]+$#i', $v)) {
    throw new StudioError(400, 'Ссылка на запись должна начинаться с http:// или https://', $key);
  }
  return $v;
}

function studio_calls_duration($in) {
  if (!isset($in['duration_sec']) || $in['duration_sec'] === '' || $in['duration_sec'] === null) return null;
  if (!is_numeric($in['duration_sec'])) throw new StudioError(400, 'Неверная длительность', 'duration_sec');
  $d = (int)$in['duration_sec'];
  if ($d < 0 || $d > 86400) throw new StudioError(400, 'Длительность от 0 до 86400 секунд', 'duration_sec');
  return $d;
}

function studio_calls_default_client($db) {
  $id = $db->query("SELECT id FROM studio_clients WHERE ext_key = 'nikitos:internal' AND deleted_at IS NULL")->fetchColumn();
  if ($id) return (int)$id;
  $at = studio_ts();
  $name = 'Студия NikAlimp';
  $db->prepare('INSERT INTO studio_clients(name, source, search, ext_key, created_by, created_at, updated_at) VALUES(?, ?, ?, ?, 0, ?, ?)')
    ->execute(array($name, 'Внутренние', studio_norm($name), 'nikitos:internal', $at, $at));
  return (int)$db->lastInsertId();
}

function studio_calls_tasks_for($db, $callIds) {
  if (!$callIds) return array();
  $in = implode(',', array_fill(0, count($callIds), '?'));
  $st = $db->prepare("SELECT ct.call_id, t.id, t.title, t.description, t.owner_id, t.due, t.status, t.client_id, c.name AS client
    FROM studio_call_tasks ct
    JOIN studio_tasks t ON t.id = ct.task_id
    JOIN studio_clients c ON c.id = t.client_id
    WHERE ct.call_id IN ($in) AND c.deleted_at IS NULL
    ORDER BY t.status IN ('done','sent'), t.due, t.id");
  $st->execute($callIds);
  $map = array();
  foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
    $cid = (int)$r['call_id'];
    unset($r['call_id']);
    $r['id'] = (int)$r['id'];
    $r['client_id'] = (int)$r['client_id'];
    $r['owner_id'] = $r['owner_id'] !== null ? (int)$r['owner_id'] : null;
    $map[$cid][] = $r;
  }
  return $map;
}

function studio_do_calls($ctx) {
  $db = $ctx['db'];
  $rows = $db->query('SELECT c.id, c.ext_id, c.title, c.call_date, c.duration_sec, c.source, c.recording_url,
      c.participants, c.summary, length(c.transcript) AS transcript_len, c.client_id, c.deal_id,
      c.created_by, c.created_at, c.updated_at, cl.name AS client_name
    FROM studio_calls c
    LEFT JOIN studio_clients cl ON cl.id = c.client_id AND cl.deleted_at IS NULL
    WHERE c.deleted_at IS NULL
    ORDER BY c.call_date DESC, c.id DESC
    LIMIT 200')->fetchAll(PDO::FETCH_ASSOC);
  $ids = array_map(function ($r) { return (int)$r['id']; }, $rows);
  $tasksMap = studio_calls_tasks_for($db, $ids);
  $calls = array();
  foreach ($rows as $r) {
    $id = (int)$r['id'];
    $tasks = isset($tasksMap[$id]) ? $tasksMap[$id] : array();
    $calls[] = array(
      'id' => $id,
      'ext_id' => $r['ext_id'],
      'title' => $r['title'],
      'call_date' => $r['call_date'],
      'duration_sec' => $r['duration_sec'] !== null ? (int)$r['duration_sec'] : null,
      'source' => $r['source'],
      'recording_url' => $r['recording_url'],
      'participants' => $r['participants'],
      'summary' => $r['summary'],
      'transcript_len' => (int)$r['transcript_len'],
      'client_id' => $r['client_id'] !== null ? (int)$r['client_id'] : null,
      'client_name' => $r['client_name'],
      'deal_id' => $r['deal_id'] !== null ? (int)$r['deal_id'] : null,
      'is_meeting' => studio_meeting($r['call_date']),
      'tasks' => $tasks,
      'created_at' => $r['created_at'],
      'updated_at' => $r['updated_at'],
    );
  }
  $clients = $db->query('SELECT id, name, site FROM studio_clients WHERE deleted_at IS NULL ORDER BY name')->fetchAll(PDO::FETCH_ASSOC);
  $deals = $db->query('SELECT id, client_id, title FROM studio_deals WHERE deleted_at IS NULL ORDER BY title')->fetchAll(PDO::FETCH_ASSOC);
  return array(
    'calls' => $calls,
    'clients' => $clients,
    'deals' => $deals,
    'today' => gmdate('Y-m-d', studio_now() + 10800),
  );
}

function studio_do_call($ctx) {
  $db = $ctx['db'];
  $id = studio_id($ctx['in'], 'id');
  $st = $db->prepare('SELECT c.*, cl.name AS client_name
    FROM studio_calls c
    LEFT JOIN studio_clients cl ON cl.id = c.client_id AND cl.deleted_at IS NULL
    WHERE c.id = ? AND c.deleted_at IS NULL');
  $st->execute(array($id));
  $r = $st->fetch(PDO::FETCH_ASSOC);
  if (!$r) throw new StudioError(404, 'Запись не найдена');
  $tasksMap = studio_calls_tasks_for($db, array($id));
  $notes = array();
  if (studio_meeting($r['call_date'])) {
    $ns = $db->prepare('SELECT id, author, body, created_at FROM studio_agenda WHERE meeting = ? ORDER BY id');
    $ns->execute(array($r['call_date']));
    $notes = $ns->fetchAll(PDO::FETCH_ASSOC);
  }
  return array(
    'call' => array(
      'id' => (int)$r['id'],
      'ext_id' => $r['ext_id'],
      'title' => $r['title'],
      'call_date' => $r['call_date'],
      'duration_sec' => $r['duration_sec'] !== null ? (int)$r['duration_sec'] : null,
      'source' => $r['source'],
      'recording_url' => $r['recording_url'],
      'participants' => $r['participants'],
      'summary' => $r['summary'],
      'transcript' => $r['transcript'],
      'client_id' => $r['client_id'] !== null ? (int)$r['client_id'] : null,
      'client_name' => $r['client_name'],
      'deal_id' => $r['deal_id'] !== null ? (int)$r['deal_id'] : null,
      'is_meeting' => studio_meeting($r['call_date']),
      'created_at' => $r['created_at'],
      'updated_at' => $r['updated_at'],
    ),
    'tasks' => isset($tasksMap[$id]) ? $tasksMap[$id] : array(),
    'agenda_notes' => $notes,
  );
}

function studio_do_call_save($ctx) {
  $db = $ctx['db'];
  $in = $ctx['in'];
  $id = studio_id($in, 'id', false);
  $old = null;
  if ($id) {
    $st = $db->prepare('SELECT * FROM studio_calls WHERE id = ? AND deleted_at IS NULL');
    $st->execute(array($id));
    $old = $st->fetch(PDO::FETCH_ASSOC);
    if (!$old) throw new StudioError(404, 'Запись не найдена');
  }
  $title = studio_text($in, 'title', 'Название встречи', 1, 160);
  $date = isset($in['call_date']) ? trim((string)$in['call_date']) : '';
  if (!studio_work_date($date)) throw new StudioError(400, 'Укажите дату встречи в формате ГГГГ-ММ-ДД', 'call_date');
  $duration = studio_calls_duration($in);
  $source = isset($in['source']) ? trim((string)$in['source']) : ($old ? $old['source'] : 'manual');
  if (!in_array($source, array('local', 'tldv', 'manual'), true)) throw new StudioError(400, 'Неизвестный источник записи', 'source');
  $url = studio_calls_url($in, 'recording_url');
  $participants = studio_text($in, 'participants', 'Участники', 0, 500, true);
  $summary = (string)studio_text($in, 'summary', 'Саммари', 0, 8000, true);
  $transcript = (string)studio_text($in, 'transcript', 'Транскрипт', 0, 150000, true);
  $cid = studio_id($in, 'client_id', false);
  if ($cid) studio_row($db, 'studio_clients', $cid);
  $deal = studio_id($in, 'deal_id', false);
  if ($deal) {
    $d = studio_row($db, 'studio_deals', $deal);
    if ($cid && (int)$d['client_id'] !== $cid) throw new StudioError(400, 'Сделка относится к другому клиенту', 'deal_id');
    if (!$cid) $cid = (int)$d['client_id'];
  }
  $at = studio_ts();
  if ($id) {
    $db->prepare('UPDATE studio_calls SET title=?, call_date=?, duration_sec=?, source=?, recording_url=?, participants=?, summary=?, transcript=?, client_id=?, deal_id=?, updated_at=? WHERE id=?')
      ->execute(array($title, $date, $duration, $source, $url, $participants, $summary, $transcript, $cid, $deal, $at, $id));
    studio_log($ctx, 'update', 'call', $id, array('title' => $old['title'], 'call_date' => $old['call_date']), array('title' => $title, 'call_date' => $date));
  } else {
    $db->prepare('INSERT INTO studio_calls(title, call_date, duration_sec, source, recording_url, participants, summary, transcript, client_id, deal_id, created_by, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)')
      ->execute(array($title, $date, $duration, $source, $url, $participants, $summary, $transcript, $cid, $deal, $ctx['uid'], $at, $at));
    $id = (int)$db->lastInsertId();
    studio_log($ctx, 'create', 'call', $id, null, array('title' => $title, 'call_date' => $date, 'source' => $source));
    if ($cid && $summary !== '' && function_exists('studio_notify_call') &&
        studio_row($db,'studio_clients',$cid)['ext_key'] === 'nikitos:internal') {
      studio_notify_call(array('title' => $title, 'call_date' => $date, 'participants' => $participants, 'summary' => $summary));
    }
  }
  return array('id' => $id);
}

function studio_do_call_delete($ctx) {
  $db = $ctx['db'];
  $id = studio_id($ctx['in'], 'id');
  $st = $db->prepare('SELECT id, title FROM studio_calls WHERE id = ? AND deleted_at IS NULL');
  $st->execute(array($id));
  $row = $st->fetch(PDO::FETCH_ASSOC);
  if (!$row) throw new StudioError(404, 'Запись не найдена');
  $at = studio_ts();
  $db->prepare('UPDATE studio_calls SET deleted_at = ?, updated_at = ? WHERE id = ?')->execute(array($at, $at, $id));
  studio_log($ctx, 'delete', 'call', $id, array('title' => $row['title']), array('deleted_at' => $at));
  return array('ok' => true);
}

function studio_do_call_task_add($ctx) {
  $db = $ctx['db'];
  $in = $ctx['in'];
  $callId = studio_id($in, 'call_id');
  $st = $db->prepare('SELECT id, title, call_date, client_id, deal_id FROM studio_calls WHERE id = ? AND deleted_at IS NULL');
  $st->execute(array($callId));
  $call = $st->fetch(PDO::FETCH_ASSOC);
  if (!$call) throw new StudioError(404, 'Запись не найдена');

  $cid = studio_id($in, 'client_id', false);
  if ($cid) studio_row($db, 'studio_clients', $cid);
  elseif ($call['client_id']) $cid = (int)$call['client_id'];
  else $cid = studio_calls_default_client($db);

  $deal = studio_id($in, 'deal_id', false);
  if ($deal && (int)studio_row($db, 'studio_deals', $deal)['client_id'] !== $cid) {
    throw new StudioError(400, 'Сделка относится к другому клиенту', 'deal_id');
  }

  $owner = studio_id($in, 'owner_id');
  if (!in_array($owner, array_column(studio_staff($db), 'id'), true)) {
    throw new StudioError(400, 'Выберите сотрудника студии', 'owner_id');
  }
  $due = isset($in['due']) ? trim((string)$in['due']) : '';
  if (!studio_work_date($due)) throw new StudioError(400, 'Укажите дату срока', 'due');
  $title = studio_text($in, 'title', 'Задача', 1, 160);
  $desc = (string)studio_text($in, 'description', 'Описание', 0, 6000, true);
  if ($desc === '') $desc = 'Со звонка «' . $call['title'] . '» (' . $call['call_date'] . ')';
  $at = studio_ts();

  $db->prepare('INSERT INTO studio_tasks(client_id, deal_id, owner_id, title, description, due, status, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?,?)')
    ->execute(array($cid, $deal, $owner, $title, $desc, $due, 'open', $at, $at));
  $taskId = (int)$db->lastInsertId();
  $db->prepare('INSERT OR IGNORE INTO studio_call_tasks(call_id, task_id) VALUES(?, ?)')->execute(array($callId, $taskId));
  studio_log($ctx, 'create', 'task', $taskId, null, array('call_id' => $callId, 'client_id' => $cid, 'owner_id' => $owner, 'title' => $title, 'due' => $due));
  return array('id' => $taskId);
}

/**
 * Импорт записей звонков и автоматических задач из плагина NikitOS по SSH (без HTTP-эндпоинта).
 * Идемпотентен по ext_id записи и названию задачи внутри звонка.
 * Возвращает также список открытых задач, назначенных на admin (Ника), для синхронизации с Todoist.
 */
function studio_calls_import($db, $payload) {
  studio_db($db);
  if (!is_array($payload) || (int)($payload['v'] ?? 0) !== 1 || !is_array($payload['calls'] ?? null)) {
    throw new InvalidArgumentException('Неверный формат пакета звонков');
  }
  $staff = studio_staff($db);
  $staffByRole = array();
  foreach ($staff as $s) $staffByRole[$s['role']][] = $s;
  $findOwner = function ($role, $name) use ($staff, $staffByRole) {
    $nameNorm = $name ? studio_norm($name) : '';
    if ($nameNorm !== '') {
      foreach ($staff as $s) {
        if (strpos(studio_norm($s['name']), $nameNorm) !== false) return (int)$s['id'];
      }
    }
    if ($role && !empty($staffByRole[$role])) return (int)$staffByRole[$role][0]['id'];
    return !empty($staff) ? (int)$staff[0]['id'] : null;
  };
  $findClient = function ($site, $name) use ($db) {
    $s = $site ? studio_ext_site($site) : null;
    if ($s) {
      $st = $db->prepare('SELECT id FROM studio_clients WHERE deleted_at IS NULL AND lower(site) = ? LIMIT 1');
      $st->execute(array($s));
      $id = $st->fetchColumn();
      if ($id) return (int)$id;
    }
    if ($name) {
      $st = $db->prepare('SELECT id FROM studio_clients WHERE deleted_at IS NULL AND search LIKE ? LIMIT 1');
      $st->execute(array(studio_like($name)));
      $id = $st->fetchColumn();
      if ($id) return (int)$id;
    }
    return null;
  };

  $imported = 0;
  $updated = 0;
  $tasksCreated = 0;
  $callIds = array();
  $notifyQueue = array();
  $at = studio_ts();

  $db->exec('BEGIN IMMEDIATE');
  try {
    foreach ($payload['calls'] as $item) {
      if (!is_array($item)) continue;
      $extId = trim((string)($item['ext_id'] ?? ''));
      $title = trim((string)($item['title'] ?? ''));
      $date = trim((string)($item['call_date'] ?? ''));
      if ($extId === '' || $title === '' || !studio_work_date($date)) continue;
      $title = mb_substr($title, 0, 160, 'UTF-8');
      $duration = isset($item['duration_sec']) && is_numeric($item['duration_sec']) ? max(0, min(86400, (int)$item['duration_sec'])) : null;
      $src = isset($item['source']) ? (string)$item['source'] : 'local';
      $source = in_array($src, array('local', 'tldv', 'manual'), true) ? $src : 'local';
      $url = isset($item['recording_url']) && preg_match('#^https?://[^\s]+$#i', trim((string)$item['recording_url'])) ? mb_substr(trim((string)$item['recording_url']), 0, 500, 'UTF-8') : null;
      $participants = mb_substr(trim((string)($item['participants'] ?? '')), 0, 500, 'UTF-8');
      $summary = mb_substr(trim((string)($item['summary'] ?? '')), 0, 8000, 'UTF-8');
      $transcript = mb_substr(trim((string)($item['transcript'] ?? '')), 0, 150000, 'UTF-8');
      $cid = $findClient($item['client_site'] ?? null, $item['client_name'] ?? null);

      // Только явно общие планёрки можно пересылать в рабочую группу.
      $shared = !empty($item['internal']) && $item['internal'] === true && empty($item['client_site']) && empty($item['client_name']);
      if ($shared) $cid = studio_calls_default_client($db);
      $isNewCall = false;
      $st = $db->prepare('SELECT id, deleted_at, client_id FROM studio_calls WHERE ext_id = ?');
      $st->execute(array($extId));
      $existing = $st->fetch(PDO::FETCH_ASSOC);
      if ($existing) {
        $callId = (int)$existing['id'];
        if ($existing['client_id']) $cid = (int)$existing['client_id'];
        if (!$existing['deleted_at']) {
          $db->prepare('UPDATE studio_calls SET title=?, call_date=?, duration_sec=COALESCE(?, duration_sec), recording_url=COALESCE(?, recording_url), participants=CASE WHEN ?!="" THEN ? ELSE participants END, summary=CASE WHEN ?!="" THEN ? ELSE summary END, transcript=CASE WHEN ?!="" THEN ? ELSE transcript END, client_id=COALESCE(client_id, ?), updated_at=? WHERE id=?')
            ->execute(array($title, $date, $duration, $url, $participants, $participants, $summary, $summary, $transcript, $transcript, $cid, $at, $callId));
          $updated++;
        }
      } else {
        $db->prepare('INSERT INTO studio_calls(ext_id, title, call_date, duration_sec, source, recording_url, participants, summary, transcript, client_id, created_by, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,0,?,?)')
          ->execute(array($extId, $title, $date, $duration, $source, $url, $participants, $summary, $transcript, $cid, $at, $at));
        $callId = (int)$db->lastInsertId();
        studio_audit_write($db, null, 'nikitos', 'create', 'call', $callId, null, array('ext_id' => $extId, 'title' => $title, 'call_date' => $date), null);
        $imported++;
        $isNewCall = true;
      }
      $callIds[] = $callId;
      $createdForCall = array();

      if (is_array($item['tasks'] ?? null)) {
        foreach ($item['tasks'] as $t) {
          if (!is_array($t)) continue;
          $tTitle = mb_substr(trim((string)($t['title'] ?? '')), 0, 160, 'UTF-8');
          if ($tTitle === '') continue;
          $dup = $db->prepare('SELECT t.id FROM studio_call_tasks ct JOIN studio_tasks t ON t.id = ct.task_id WHERE ct.call_id = ? AND lower(t.title) = lower(?) LIMIT 1');
          $dup->execute(array($callId, $tTitle));
          if ($dup->fetchColumn()) continue;
          $tCid = $findClient($t['client_site'] ?? null, $t['client_name'] ?? null);
          if ($tCid || !empty($t['client_site']) || !empty($t['client_name'])) $shared=false;
          if (!$tCid) $tCid = $cid ? $cid : studio_calls_default_client($db);
          $ownerId = $findOwner($t['owner_role'] ?? null, $t['owner_name'] ?? null);
          $due = isset($t['due']) && studio_work_date($t['due']) ? $t['due'] : gmdate('Y-m-d', strtotime($date . ' UTC') + 3 * 86400);
          $tDesc = mb_substr(trim((string)($t['description'] ?? '')), 0, 6000, 'UTF-8');
          if ($tDesc === '') $tDesc = 'Со звонка «' . $title . '» (' . $date . ')';
          $db->prepare('INSERT INTO studio_tasks(client_id, owner_id, title, description, due, status, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?)')
            ->execute(array($tCid, $ownerId, $tTitle, $tDesc, $due, 'open', $at, $at));
          $taskId = (int)$db->lastInsertId();
          $db->prepare('INSERT OR IGNORE INTO studio_call_tasks(call_id, task_id) VALUES(?, ?)')->execute(array($callId, $taskId));
          studio_audit_write($db, null, 'nikitos', 'create', 'task', $taskId, null, array('call_id' => $callId, 'owner_id' => $ownerId, 'title' => $tTitle, 'due' => $due), null);
          $createdForCall[] = array('title' => $tTitle, 'owner_id' => $ownerId, 'owner_role' => $t['owner_role'] ?? null, 'owner_name' => $t['owner_name'] ?? null, 'due' => $due);
          $tasksCreated++;
        }
      }
      if ($shared && $isNewCall && ($summary !== '' || !empty($createdForCall))) {
        $notifyQueue[] = array(
          'call' => array('title' => $title, 'call_date' => $date, 'participants' => $participants, 'summary' => $summary),
          'tasks' => $createdForCall,
        );
      }
    }
    $db->exec('COMMIT');
  } catch (Throwable $e) {
    $db->exec('ROLLBACK');
    throw $e;
  }

  if ($notifyQueue && function_exists('studio_notify_call')) {
    $staffById = array();
    foreach ($staff as $s) $staffById[(int)$s['id']] = $s;
    foreach ($notifyQueue as $nq) {
      studio_notify_call($nq['call'], $nq['tasks'], $staffById);
    }
  }

  // Возвращаем открытые задачи со звонков, где ответственный — admin (Ник), для синхронизации в личный Todoist.
  $adminIds = array_map(function ($s) { return (int)$s['id']; }, isset($staffByRole['admin']) ? $staffByRole['admin'] : array());
  $adminTasks = array();
  if ($adminIds) {
    $in = implode(',', array_fill(0, count($adminIds), '?'));
    $st = $db->prepare("SELECT t.id, t.title, t.description, t.due, t.status, c.name AS client, sc.id AS call_id, sc.title AS call_title, sc.call_date, sc.recording_url
      FROM studio_tasks t
      JOIN studio_clients c ON c.id = t.client_id
      LEFT JOIN studio_call_tasks ct ON ct.task_id = t.id
      LEFT JOIN studio_calls sc ON sc.id = ct.call_id AND sc.deleted_at IS NULL
      WHERE t.owner_id IN ($in) AND t.status IN ('open', 'doing', 'waiting') AND c.deleted_at IS NULL
      ORDER BY t.due, t.id");
    $st->execute($adminIds);
    $adminTasks = $st->fetchAll(PDO::FETCH_ASSOC);
  }

  return array(
    'imported' => $imported,
    'updated' => $updated,
    'tasks_created' => $tasksCreated,
    'call_ids' => $callIds,
    'admin_tasks' => $adminTasks,
  );
}
