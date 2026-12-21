<?php
// Очередь сообщений рабочей Telegram-группы команды и действия бота в Студии.
// HTTP-вход: только account.php?a=tg_group_msg (по X-Bot-Secret).
// Обработка (pull / apply): только по SSH (PHP CLI из плагина NikitOS).
if (basename(isset($_SERVER['SCRIPT_FILENAME']) ? $_SERVER['SCRIPT_FILENAME'] : '') === basename(__FILE__)) { http_response_code(404); exit; }

require_once __DIR__ . '/studio-notify.php';

function studio_group_schema($db) {
  $db->exec("CREATE TABLE IF NOT EXISTS studio_group_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    chat_id TEXT NOT NULL,
    message_id INTEGER NOT NULL,
    reply_to_message_id INTEGER,
    from_tg_id TEXT NOT NULL DEFAULT '',
    from_username TEXT NOT NULL DEFAULT '',
    from_name TEXT NOT NULL DEFAULT '',
    is_bot INTEGER NOT NULL DEFAULT 0,
    text TEXT NOT NULL,
    created_at TEXT NOT NULL,
    processed_at TEXT,
    UNIQUE(chat_id, message_id)
  )");
  $db->exec('CREATE INDEX IF NOT EXISTS studio_group_pending ON studio_group_messages(chat_id, is_bot, processed_at, id)');
}

/** Принимает входящее сообщение из разрешённой Telegram-группы от воркера @nikalimpbot. */
function studio_group_ingest($db, $in) {
  studio_group_schema($db);
  $allowed = studio_group_chat_id();
  $chatId = trim((string)acc_v($in['chat_id'], ''));
  if ($allowed === '' || $chatId !== $allowed) {
    return array('ok' => false, 'error' => 'Чат не разрешён', 'status' => 403);
  }
  $messageId = isset($in['message_id']) && is_numeric($in['message_id']) ? (int)$in['message_id'] : 0;
  $text = trim((string)acc_v($in['text'], ''));
  if ($messageId <= 0 || $text === '') {
    return array('ok' => true, 'saved' => false);
  }
  $text = studio_tg_cut($text, 4000);
  $replyTo = isset($in['reply_to_message_id']) && is_numeric($in['reply_to_message_id']) ? (int)$in['reply_to_message_id'] : null;
  $fromTgId = preg_replace('/[^0-9]/', '', (string)acc_v($in['from_tg_id'], ''));
  if (!preg_match('/^[0-9]+$/D',(string)($in['from_tg_id'] ?? '')) || !studio_is_staff(['tg_id'=>$fromTgId])) {
    return ['ok'=>false,'saved'=>false,'status'=>403,'error'=>'Нужен доступ сотрудника'];
  }
  $fromUsername = acc_clean(ltrim((string)acc_v($in['from_username'], ''), '@'), 64);
  $fromName = acc_clean((string)acc_v($in['from_name'], ''), 120);
  $now = gmdate('Y-m-d\TH:i:s\Z');

  $st = $db->prepare('INSERT OR IGNORE INTO studio_group_messages
    (chat_id, message_id, reply_to_message_id, from_tg_id, from_username, from_name, is_bot, text, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)');
  $st->execute(array($chatId, $messageId, $replyTo, $fromTgId, $fromUsername, $fromName, $text, $now));
  $saved = $st->rowCount() > 0;

  // Храним историю не дольше 30 дней
  $cutoff = gmdate('Y-m-d\TH:i:s\Z', time() - 30 * 86400);
  $db->prepare('DELETE FROM studio_group_messages WHERE created_at < ?')->execute(array($cutoff));

  return array('ok' => true, 'saved' => $saved);
}

/** Возвращает необработанные сообщения группы и срез данных Студии для ИИ-ассистента. */
function studio_group_pull($db) {
  studio_db($db);
  studio_group_schema($db);
  // В общей группе доступны только данные внутреннего проекта.
  $chatId = studio_group_chat_id();
  if ($chatId === '') return array('pending' => array());

  $st = $db->prepare('SELECT id, message_id, reply_to_message_id, from_tg_id, from_username, from_name, text, created_at
    FROM studio_group_messages
    WHERE chat_id = ? AND is_bot = 0 AND processed_at IS NULL
    ORDER BY id ASC LIMIT 20');
  $st->execute(array($chatId));
  $pending = $st->fetchAll(PDO::FETCH_ASSOC);
  $pending = array_values(array_filter($pending, function($row) {
    return studio_is_staff(['tg_id'=>$row['from_tg_id']]);
  }));
  if (!$pending) return array('pending' => array());

  $hst = $db->prepare('SELECT id, message_id, reply_to_message_id, from_tg_id, from_username, from_name, is_bot, text, created_at
    FROM studio_group_messages
    WHERE chat_id = ?
    ORDER BY id DESC LIMIT 25');
  $hst->execute(array($chatId));
  $history = array_values(array_filter(array_reverse($hst->fetchAll(PDO::FETCH_ASSOC)),function($row) {
    return !$row['is_bot'] && studio_is_staff(['tg_id'=>$row['from_tg_id']]);
  }));

  $now = studio_now();
  $today = gmdate('Y-m-d', $now + 10800);
  $day = strtotime(max($today, '2026-12-21') . ' UTC');
  while (!studio_meeting(gmdate('Y-m-d', $day)) || $day + 9 * 3600 <= $now) $day += 86400;
  $nextMeeting = gmdate('Y-m-d', $day);

  $staff = studio_staff($db);
  $staffById = array();
  foreach ($staff as $s) $staffById[(int)$s['id']] = $s;

  $taskRows = $db->query("SELECT t.id, t.title, t.due, t.status, t.owner_id, c.name AS client
    FROM studio_tasks t
    JOIN studio_clients c ON c.id = t.client_id
    WHERE c.deleted_at IS NULL AND c.ext_key='nikitos:internal' AND t.status
      IN ('open', 'doing', 'waiting')
      AND NOT EXISTS (SELECT 1 FROM studio_call_tasks ct JOIN studio_calls sc ON sc.id=ct.call_id
        WHERE ct.task_id=t.id AND (sc.client_id IS NULL OR sc.client_id<>t.client_id))
    ORDER BY t.due, t.id LIMIT 40")->fetchAll(PDO::FETCH_ASSOC);
  $tasks = array();

  foreach ($taskRows as $r) {
    $ow = isset($staffById[(int)$r['owner_id']]) ? $staffById[(int)$r['owner_id']] : null;
    $tasks[] = array(
      'id' => (int)$r['id'],
      'title' => $r['title'],
      'due' => $r['due'],
      'status' => $r['status'],
      'owner_name' => $ow ? $ow['name'] : '',
      'owner_role' => $ow ? $ow['role'] : '',
      'client' => $r['client'],
    );
  }

  $agSt = $db->prepare('SELECT id, body, created_at FROM studio_agenda WHERE meeting = ? ORDER BY id');
  $agSt->execute(array($nextMeeting));
  $agenda = $agSt->fetchAll(PDO::FETCH_ASSOC);

  $clients = $db->query('SELECT id, name, site, substr(COALESCE(notes, \'\'), 1, 200) AS notes
    FROM studio_clients WHERE deleted_at IS NULL AND ext_key=\'nikitos:internal\' ORDER BY updated_at DESC LIMIT 60')->fetchAll(PDO::FETCH_ASSOC);

  $deals = $db->query('SELECT d.id, d.title, d.amount, c.name AS client, s.title AS stage
    FROM studio_deals d
    JOIN studio_clients c ON c.id = d.client_id
    JOIN studio_stages s ON s.id = d.stage_id
    WHERE d.deleted_at IS NULL AND c.ext_key=\'nikitos:internal\' AND c.deleted_at IS NULL AND s.archived_at IS NULL
    ORDER BY d.updated_at DESC LIMIT 40')->fetchAll(PDO::FETCH_ASSOC);

  $calls = $db->query('SELECT id, title, call_date, substr(COALESCE(summary, \'\'), 1, 400) AS summary
    FROM studio_calls WHERE deleted_at IS NULL AND client_id IN (SELECT id FROM studio_clients WHERE ext_key=\'nikitos:internal\' AND deleted_at IS NULL) ORDER BY call_date DESC, id DESC LIMIT 5')->fetchAll(PDO::FETCH_ASSOC);

  return array(
    'chat_id' => $chatId,
    'pending' => $pending,
    'history' => $history,
    'studio' => array(
      'today' => $today,
      'next_meeting' => $nextMeeting,
      'staff' => $staff,
      'tasks' => $tasks,
      'agenda' => $agenda,
      'clients' => $clients,
      'deals' => $deals,
      'recent_calls' => $calls,
    ),
  );
}

/** Применяет действия бота из группового чата, помечает сообщения обработанными и отправляет ответ в Telegram. */
function studio_group_apply($db, $payload) {
  studio_db($db);
  studio_group_schema($db);
  if (!is_array($payload)) throw new InvalidArgumentException('Неверный формат пакета');

  $chatId = studio_group_chat_id();
  $at = studio_ts();
  $today = gmdate('Y-m-d', studio_now() + 10800);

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
  $findClient = function ($id, $name) use ($db) {
    if ($id && is_numeric($id)) {
      $st = $db->prepare('SELECT id FROM studio_clients WHERE id = ? AND deleted_at IS NULL');
      $st->execute(array((int)$id));
      $found = $st->fetchColumn();
      if ($found) return (int)$found;
    }
    if ($name) {
      $st = $db->prepare('SELECT id FROM studio_clients WHERE deleted_at IS NULL AND search LIKE ? LIMIT 1');
      $st->execute(array(studio_like($name)));
      $found = $st->fetchColumn();
      if ($found) return (int)$found;
    }
    return null;
  };

  $applied = array();
  $adminTasksCreated = array();

  $db->exec('BEGIN IMMEDIATE');
  try {
    $msgIds = isset($payload['processed_ids']) && is_array($payload['processed_ids']) ? $payload['processed_ids'] : array();
    $cleanIds = array_values(array_filter(array_map('intval', $msgIds), function ($v) { return $v > 0; }));
    if ($cleanIds) {
      $in = implode(',', array_fill(0, count($cleanIds), '?'));
      $db->prepare("UPDATE studio_group_messages SET processed_at = ? WHERE id IN ($in) AND processed_at IS NULL")
        ->execute(array_merge(array($at), $cleanIds));
    }

    $actions = isset($payload['actions']) && is_array($payload['actions']) ? $payload['actions'] : array();
    foreach ($actions as $act) {
      if (!is_array($act)) continue;
      $type = (string)($act['type'] ?? '');

      if ($type === 'create_task') {
        $title = mb_substr(trim((string)($act['title'] ?? '')), 0, 160, 'UTF-8');
        if ($title === '') continue;
        $cid = $findClient($act['client_id'] ?? null, $act['client_name'] ?? null);
        if (!$cid && (!empty($act['client_id']) || !empty($act['client_name']))) continue;
        if (!$cid) $cid = studio_calls_default_client($db);
        if (!studio_group_shared($db,$cid)) continue;
        $role = ($act['owner_role'] ?? '') === 'manager' ? 'manager' : 'admin';
        $ownerId = $findOwner($role, $act['owner_name'] ?? null);
        $due = isset($act['due']) && studio_work_date($act['due']) ? $act['due'] : gmdate('Y-m-d', strtotime($today . ' UTC') + 2 * 86400);
        $desc = mb_substr(trim((string)($act['description'] ?? 'Из рабочей группы Telegram')), 0, 2000, 'UTF-8');
        $db->prepare('INSERT INTO studio_tasks(client_id, owner_id, title, description, due, status, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?)')
          ->execute(array($cid, $ownerId, $title, $desc, $due, 'open', $at, $at));
        $tid = (int)$db->lastInsertId();
        studio_audit_write($db, null, 'bot', 'create', 'task', $tid, null, array('title' => $title, 'owner_id' => $ownerId, 'due' => $due), null);
        $applied[] = array('type' => 'create_task', 'id' => $tid, 'title' => $title, 'due' => $due);
        if ($role === 'admin') {
          $cName = (string)$db->query('SELECT name FROM studio_clients WHERE id = ' . (int)$cid)->fetchColumn();
          $adminTasksCreated[] = array(
            'id' => $tid, 'title' => $title, 'description' => $desc, 'due' => $due,
            'status' => 'open', 'client' => $cName ?: 'Студия NikAlimp',
            'call_id' => null, 'call_title' => null, 'call_date' => null, 'recording_url' => null,
          );
        }
      } elseif ($type === 'complete_task') {
        $tid = isset($act['task_id']) && is_numeric($act['task_id']) ? (int)$act['task_id'] : 0;
        if ($tid <= 0) continue;
        $st = $db->prepare('SELECT id, title, status, client_id FROM studio_tasks WHERE id = ? AND report_date IS NULL AND NOT EXISTS (SELECT 1 FROM studio_call_tasks ct JOIN studio_calls sc ON sc.id=ct.call_id WHERE ct.task_id=studio_tasks.id AND (sc.client_id IS NULL OR sc.client_id<>studio_tasks.client_id))');
        $st->execute(array($tid));
        $row = $st->fetch(PDO::FETCH_ASSOC);
        if (!$row || !studio_group_shared($db,$row['client_id']) || $row['status'] === 'done') continue;
        $db->prepare("UPDATE studio_tasks SET status = 'done', version=version+1, updated_at = ? WHERE id = ?")->execute(array($at, $tid));
        studio_audit_write($db, null, 'bot', 'update', 'task', $tid, array('status' => $row['status']), array('status' => 'done'), null);
        $applied[] = array('type' => 'complete_task', 'id' => $tid, 'title' => $row['title']);
      } elseif ($type === 'add_agenda') {
        $body = mb_substr(trim((string)($act['body'] ?? '')), 0, 2000, 'UTF-8');
        if ($body === '') continue;
        $meeting = isset($act['meeting']) && studio_meeting($act['meeting']) ? $act['meeting'] : null;
        if (!$meeting) {
          $day = strtotime(max($today, '2026-12-21') . ' UTC');
          while (!studio_meeting(gmdate('Y-m-d', $day)) || $day + 9 * 3600 <= studio_now()) $day += 86400;
          $meeting = gmdate('Y-m-d', $day);
        }
        $authorId = !empty($staffByRole['admin']) ? (int)$staffByRole['admin'][0]['id'] : (!empty($staff) ? (int)$staff[0]['id'] : 0);
        if ($authorId > 0) {
          $db->prepare('INSERT INTO studio_agenda(meeting, author, body, created_at) VALUES(?,?,?,?)')
            ->execute(array($meeting, $authorId, $body, $at));
          $aid = (int)$db->lastInsertId();
          studio_audit_write($db, null, 'bot', 'create', 'agenda', $aid, null, array('meeting' => $meeting, 'body' => $body), null);
          $applied[] = array('type' => 'add_agenda', 'id' => $aid, 'meeting' => $meeting);
        }
      } elseif ($type === 'add_client_note') {
        $note = mb_substr(trim((string)($act['note'] ?? '')), 0, 1000, 'UTF-8');
        $cid = $findClient($act['client_id'] ?? null, $act['client_name'] ?? null);
        if ($note === '' || !$cid || !studio_group_shared($db,$cid)) continue;
        $st = $db->prepare('SELECT id, name, notes FROM studio_clients WHERE id = ?');
        $st->execute(array($cid));
        $cl = $st->fetch(PDO::FETCH_ASSOC);
        if (!$cl) continue;
        $nextNotes = trim((string)$cl['notes']);
        $nextNotes = ($nextNotes !== '' ? $nextNotes . "\n" : '') . '[' . $today . '] ' . $note;
        $db->prepare('UPDATE studio_clients SET notes = ?, updated_at = ? WHERE id = ?')
          ->execute(array(mb_substr($nextNotes, 0, 8000, 'UTF-8'), $at, $cid));
        studio_audit_write($db, null, 'bot', 'update', 'client', $cid, null, array('note_added' => $note), null);
        $applied[] = array('type' => 'add_client_note', 'client_id' => $cid, 'client' => $cl['name']);
      }
    }
    $db->exec('COMMIT');
  } catch (Throwable $e) {
    $db->exec('ROLLBACK');
    throw $e;
  }

  $sent = null;
  $reply = trim((string)($payload['reply'] ?? ''));
  if ($reply !== '' && $chatId !== '') {
    $replyOpts = array('parse_mode' => 'HTML');
    if (!empty($payload['reply_to_message_id']) && is_numeric($payload['reply_to_message_id'])) {
      $replyOpts['reply_to_message_id'] = (int)$payload['reply_to_message_id'];
    }
    $sent = studio_tg_notify($reply, $replyOpts);
    $botMsgId = !empty($sent['message_id']) && is_numeric($sent['message_id']) ? (int)$sent['message_id'] : -(int)floor(microtime(true) * 1000);
    $db->prepare('INSERT OR IGNORE INTO studio_group_messages
      (chat_id, message_id, reply_to_message_id, from_tg_id, from_username, from_name, is_bot, text, created_at, processed_at)
      VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?)')
      ->execute(array(
        $chatId,
        $botMsgId,
        $replyOpts['reply_to_message_id'] ?? null,
        '0',
        'nikalimpbot',
        'Бот NikAlimp',
        strip_tags($reply),
        $at,
        $at,
      ));
  }

  return array(
    'ok' => true,
    'applied' => $applied,
    'sent' => $sent,
    'admin_tasks_created' => $adminTasksCreated,
  );
}

function studio_group_shared($db,$id) {
  $q=$db->prepare("SELECT 1 FROM studio_clients WHERE id=? AND deleted_at IS NULL AND ext_key='nikitos:internal'");
  $q->execute([$id]);
  return (bool)$q->fetchColumn();
}
