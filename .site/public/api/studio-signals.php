<?php
// Сигналы Студии (Telegram-чаты и веб-источники RSS). Доступ из HTTP только через studio_handle.
if (!defined('STUDIO_SCHEMA')) { http_response_code(404); exit; }

function studio_signals_schema($db) {
  $db->exec("CREATE TABLE IF NOT EXISTS studio_signals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ext_id TEXT NOT NULL UNIQUE,
    kind TEXT NOT NULL,
    ts TEXT NOT NULL,
    source TEXT NOT NULL,
    chat TEXT NOT NULL,
    author TEXT NOT NULL,
    contact TEXT,
    link TEXT NOT NULL,
    groups_json TEXT NOT NULL,
    text TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new',
    deal_id INTEGER REFERENCES studio_deals(id),
    reviewed_by INTEGER REFERENCES users(id),
    reviewed_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL)");
  $db->exec('CREATE INDEX IF NOT EXISTS studio_signals_status ON studio_signals (status, ts)');
}

function studio_signal_out($r) {
  $groups = json_decode((string)$r['groups_json'], true);
  return array(
    'id' => (int)$r['id'],
    'ext_id' => $r['ext_id'],
    'kind' => $r['kind'],
    'ts' => $r['ts'],
    'source' => $r['source'],
    'chat' => $r['chat'],
    'author' => $r['author'],
    'contact' => $r['contact'],
    'link' => $r['link'],
    'groups' => is_array($groups) ? array_values($groups) : array(),
    'text' => $r['text'],
    'status' => $r['status'],
    'deal_id' => $r['deal_id'] === null ? null : (int)$r['deal_id'],
    'reviewed_by' => $r['reviewed_by'] === null ? null : (int)$r['reviewed_by'],
    'reviewed_at' => $r['reviewed_at'],
  );
}

/**
 * Импорт сигналов из NikitOS по SSH: { v: 1, signals: [{ id, kind, ts, source, chat, author, contact, link, groups, text, status }] }.
 * Новые записи добавляются; существующие по ext_id не перезаписываются, чтобы не сбить решения команды.
 */
function studio_signals_import($db, $payload) {
  studio_db($db);
  if (!is_array($payload) || !isset($payload['v']) || $payload['v'] !== 1 || !isset($payload['signals']) || !is_array($payload['signals'])) {
    throw new StudioError(400, 'Неверный формат выгрузки сигналов');
  }
  if (count($payload['signals']) > 2000) throw new StudioError(400, 'Слишком много сигналов в выгрузке');
  $now = studio_ts();
  $imported = 0;
  $skipped = 0;

  $db->exec('BEGIN IMMEDIATE');
  try {
    $check = $db->prepare('SELECT id FROM studio_signals WHERE ext_id = ?');
    $ins = $db->prepare('INSERT INTO studio_signals
      (ext_id, kind, ts, source, chat, author, contact, link, groups_json, text, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    foreach ($payload['signals'] as $raw) {
      if (!is_array($raw)) { $skipped++; continue; }
      $extId = studio_ext_str(isset($raw['id']) ? $raw['id'] : null, 120);
      if ($extId === null) { $skipped++; continue; }
      $check->execute(array($extId));
      if ($check->fetchColumn()) { $skipped++; continue; }

      $kind = isset($raw['kind']) && in_array($raw['kind'], array('telegram', 'web'), true)
        ? $raw['kind']
        : (strpos($extId, 'w-') === 0 ? 'web' : 'telegram');
      $ts = studio_ext_str(isset($raw['ts']) ? $raw['ts'] : null, 40);
      if ($ts === null) $ts = $now;
      $chat = studio_ext_str(isset($raw['chat']) ? $raw['chat'] : null, 160);
      if ($chat === null) $chat = $kind === 'web' ? 'Веб' : 'Telegram';
      $source = studio_ext_str(isset($raw['source']) ? $raw['source'] : null, 160);
      if ($source === null) $source = $kind === 'web' ? $chat : 'Telegram';
      $author = studio_ext_str(isset($raw['author']) ? $raw['author'] : null, 160);
      if ($author === null) $author = '';
      $contact = studio_ext_str(isset($raw['contact']) ? $raw['contact'] : null, 40);
      if ($contact !== null) {
        $contact = preg_match('/^@?([A-Za-z0-9_]{3,32})$/', $contact, $m) ? $m[1] : null;
      }
      $link = studio_ext_str(isset($raw['link']) ? $raw['link'] : null, 600);
      if ($link === null || !preg_match('~^https?://~i', $link)) $link = '';
      $groups = array();
      if (isset($raw['groups']) && is_array($raw['groups'])) {
        foreach (array_slice($raw['groups'], 0, 12) as $g) {
          $gs = studio_ext_str($g, 60);
          if ($gs !== null) $groups[] = $gs;
        }
      }
      $text = studio_ext_str(isset($raw['text']) ? $raw['text'] : null, 4000);
      if ($text === null) { $skipped++; continue; }
      $status = isset($raw['status']) && in_array($raw['status'], array('new', 'accepted', 'rejected'), true) ? $raw['status'] : 'new';

      $ins->execute(array(
        $extId, $kind, $ts, $source, $chat, $author, $contact, $link,
        json_encode($groups, JSON_UNESCAPED_UNICODE), $text, $status, $now, $now,
      ));
      $imported++;
    }
    $db->prepare("INSERT OR REPLACE INTO studio_meta (k, v) VALUES ('signals_sync_at', ?)")->execute(array($now));
    $db->exec('COMMIT');
  } catch (Throwable $e) {
    $db->exec('ROLLBACK');
    throw $e;
  }
  $totalNew = (int)$db->query("SELECT COUNT(*) FROM studio_signals WHERE status = 'new'")->fetchColumn();
  return array('imported' => $imported, 'skipped' => $skipped, 'total_new' => $totalNew);
}

function studio_do_signals($ctx) {
  $db = $ctx['db'];
  // Все новые + последние разобранные: хватает для мгновенных фильтров и свайпов без лишних запросов.
  $rowsNew = $db->query("SELECT * FROM studio_signals WHERE status = 'new' ORDER BY ts DESC, id DESC LIMIT 400")->fetchAll();
  $rowsAcc = $db->query("SELECT * FROM studio_signals WHERE status = 'accepted' ORDER BY COALESCE(reviewed_at, ts) DESC, id DESC LIMIT 200")->fetchAll();
  $rowsRej = $db->query("SELECT * FROM studio_signals WHERE status = 'rejected' ORDER BY COALESCE(reviewed_at, ts) DESC, id DESC LIMIT 100")->fetchAll();
  $all = array_merge($rowsNew, $rowsAcc, $rowsRej);
  $syncAt = $db->query("SELECT v FROM studio_meta WHERE k = 'signals_sync_at'")->fetchColumn();
  return array(
    'signals' => array_map('studio_signal_out', $all),
    'sync_at' => $syncAt === false ? null : (string)$syncAt,
  );
}

function studio_do_signal_status($ctx) {
  $db = $ctx['db'];
  $in = $ctx['in'];
  $id = studio_id($in);
  $status = isset($in['status']) ? (string)$in['status'] : '';
  if (!in_array($status, array('new', 'accepted', 'rejected'), true)) {
    throw new StudioError(400, 'Недопустимый статус сигнала', 'status');
  }
  $st = $db->prepare('SELECT * FROM studio_signals WHERE id = ?');
  $st->execute(array($id));
  $row = $st->fetch();
  if (!$row) throw new StudioError(404, 'Сигнал не найден');

  if ($row['status'] !== $status) {
    $now = studio_ts();
    $revBy = $status === 'new' ? null : $ctx['uid'];
    $revAt = $status === 'new' ? null : $now;
    $db->prepare('UPDATE studio_signals SET status = ?, reviewed_by = ?, reviewed_at = ?, updated_at = ? WHERE id = ?')
      ->execute(array($status, $revBy, $revAt, $now, $id));
    studio_log($ctx, 'update', 'signal', $id, array('status' => $row['status']), array('status' => $status));
  }
  $st->execute(array($id));
  return array('signal' => studio_signal_out($st->fetch()));
}

function studio_do_signal_to_deal($ctx) {
  $db = $ctx['db'];
  $in = $ctx['in'];
  $id = studio_id($in);
  $st = $db->prepare('SELECT * FROM studio_signals WHERE id = ?');
  $st->execute(array($id));
  $sig = $st->fetch();
  if (!$sig) throw new StudioError(404, 'Сигнал не найден');

  // Если сделка уже создана и не удалена — возвращаем её без дубля.
  if ($sig['deal_id'] !== null) {
    $sd = $db->prepare('SELECT id, client_id FROM studio_deals WHERE id = ? AND deleted_at IS NULL');
    $sd->execute(array((int)$sig['deal_id']));
    $existing = $sd->fetch();
    if ($existing) {
      return array(
        'deal' => studio_deal_full($db, (int)$existing['id']),
        'client' => studio_client_out(studio_row($db, 'studio_clients', (int)$existing['client_id'], true)),
        'signal' => studio_signal_out($sig),
      );
    }
  }

  $stage = studio_first_open($db);
  if (!$stage) throw new StudioError(409, 'Нет открытого этапа для сделки');
  $now = studio_ts();

  // Ищем существующего клиента по Telegram, иначе создаём нового.
  $client = null;
  if (!empty($sig['contact'])) {
    $sc = $db->prepare('SELECT * FROM studio_clients WHERE deleted_at IS NULL AND LOWER(telegram) = LOWER(?) ORDER BY id LIMIT 1');
    $sc->execute(array($sig['contact']));
    $client = $sc->fetch();
  }
  if (!$client) {
    $rawName = isset($in['client_name']) ? studio_text($in, 'client_name', 'Имя клиента', 1, 120) : null;
    if ($rawName === null) {
      $cand = trim((string)$sig['author']);
      if ($cand === '' && !empty($sig['contact'])) $cand = '@' . $sig['contact'];
      if ($cand === '') $cand = $sig['chat'];
      $rawName = mb_substr($cand, 0, 120, 'UTF-8');
    }
    $source = mb_substr('Сигнал · ' . $sig['source'], 0, 60, 'UTF-8');
    $notesParts = array();
    if (!empty($sig['link'])) $notesParts[] = $sig['link'];
    $notesParts[] = mb_substr($sig['text'], 0, 1500, 'UTF-8');
    $notes = implode("\n\n", $notesParts);
    $cf = array(
      'name' => $rawName,
      'contact' => null,
      'telegram' => $sig['contact'] ? $sig['contact'] : null,
      'site' => null,
      'source' => $source,
      'notes' => $notes,
    );
    $db->prepare('INSERT INTO studio_clients (name, contact, telegram, site, source, notes, search, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      ->execute(array($cf['name'], null, $cf['telegram'], null, $cf['source'], $cf['notes'], studio_client_search($cf), $ctx['uid'], $now, $now));
    $clientId = (int)$db->lastInsertId();
    studio_assign_created($ctx,$clientId);
    studio_log($ctx, 'create', 'client', $clientId, null, $cf);
    $client = studio_row($db, 'studio_clients', $clientId);
  } else {
    $clientId = (int)$client['id'];
    studio_check_client($ctx,$clientId);
  }

  $dealTitle = isset($in['title']) ? studio_text($in, 'title', 'Название сделки', 1, 160) : null;
  if ($dealTitle === null) {
    $firstLine = trim(preg_replace('/\s+/u', ' ', explode("\n", (string)$sig['text'])[0]));
    $dealTitle = $firstLine !== '' ? mb_substr($firstLine, 0, 100, 'UTF-8') : ('Запрос · ' . $sig['chat']);
  }
  $pos = (int)$db->query('SELECT COALESCE(MAX(position), -1) + 1 FROM studio_deals WHERE stage_id = ' . (int)$stage['id'] . ' AND deleted_at IS NULL')->fetchColumn();
  $search = studio_norm($dealTitle . ' ' . $client['name']);
  $db->prepare('INSERT INTO studio_deals (client_id, title, search, stage_id, stage_at, position, amount, outcome, owner_id, created_by, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?, ?)')
    ->execute(array($clientId, $dealTitle, $search, (int)$stage['id'], $now, $pos, $ctx['uid'], $ctx['uid'], $now, $now));
  $dealId = (int)$db->lastInsertId();
  studio_log($ctx, 'create', 'deal', $dealId, null, array(
    'client_id' => $clientId, 'title' => $dealTitle, 'stage_id' => (int)$stage['id'], 'owner_id' => $ctx['uid'],
  ));

  $db->prepare("UPDATE studio_signals SET status = 'accepted', deal_id = ?, reviewed_by = ?, reviewed_at = ?, updated_at = ? WHERE id = ?")
    ->execute(array($dealId, $ctx['uid'], $now, $now, $id));
  studio_log($ctx, 'update', 'signal', $id, array('status' => $sig['status'], 'deal_id' => $sig['deal_id']), array('status' => 'accepted', 'deal_id' => $dealId));

  $st->execute(array($id));
  return array(
    'deal' => studio_deal_full($db, $dealId),
    'client' => studio_client_out($client),
    'signal' => studio_signal_out($st->fetch()),
  );
}
