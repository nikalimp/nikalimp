<?php
// Входящие заявки с сайта, кабинета и записи на консультацию. Доступ из HTTP только через studio_handle.
if (!defined('STUDIO_SCHEMA')) { http_response_code(404); exit; }

function studio_leads_schema($db) {
  $db->exec("CREATE TABLE IF NOT EXISTS studio_lead_state (
    ext_id TEXT PRIMARY KEY,
    status TEXT NOT NULL DEFAULT 'new',
    deal_id INTEGER REFERENCES studio_deals(id),
    reviewed_by INTEGER REFERENCES users(id),
    reviewed_at TEXT,
    updated_at TEXT NOT NULL)");
}

function studio_lead_ext_id($time, $name, $contact) {
  return 's-' . substr(sha1($time . '|' . $name . '|' . $contact), 0, 12);
}

function studio_lead_tg($contact) {
  $c = trim((string)$contact);
  if (preg_match('/^@([A-Za-z][A-Za-z0-9_]{3,31})$/', $c, $m)) return $m[1];
  if (preg_match('~(?:^|/)t\.me/([A-Za-z][A-Za-z0-9_]{3,31})(?:$|[/?#])~i', $c, $m)) return $m[1];
  return null;
}

/** Читает журнал заявок с сайта и кабинета (LEADS_DIR/leads.jsonl), свежие сверху. IP не отдаётся. */
function studio_leads_read_file($limit = 500) {
  $file = LEADS_DIR . '/leads.jsonl';
  if (!is_file($file)) return array();
  $lines = @file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
  if (!is_array($lines)) return array();
  $seen = array();
  $out = array();
  for ($i = count($lines) - 1; $i >= 0; $i--) {
    $r = json_decode($lines[$i], true);
    if (!is_array($r)) continue;
    $ts = isset($r['time']) && is_string($r['time']) ? $r['time'] : '';
    $name = isset($r['name']) && is_string($r['name']) ? $r['name'] : '';
    $contact = isset($r['contact']) && is_string($r['contact']) ? $r['contact'] : '';
    if ($ts === '' || ($name === '' && $contact === '')) continue;
    $extId = studio_lead_ext_id($ts, $name, $contact);
    if (isset($seen[$extId])) continue;
    $seen[$extId] = true;
    $out[] = array(
      'ext_id' => $extId,
      'ts' => $ts,
      'name' => $name,
      'contact' => $contact,
      'site' => isset($r['site']) && is_string($r['site']) ? $r['site'] : '',
      'task' => isset($r['task']) && is_string($r['task']) ? $r['task'] : '',
      'offer' => isset($r['offer']) && is_string($r['offer']) ? $r['offer'] : '',
      'page' => isset($r['page']) && is_string($r['page']) ? $r['page'] : '',
    );
    if (count($out) >= $limit) break;
  }
  return $out;
}

function studio_leads_state_map($db) {
  $map = array();
  foreach ($db->query('SELECT * FROM studio_lead_state')->fetchAll() as $r) {
    $map[$r['ext_id']] = array(
      'status' => $r['status'],
      'deal_id' => $r['deal_id'] === null ? null : (int)$r['deal_id'],
      'reviewed_by' => $r['reviewed_by'] === null ? null : (int)$r['reviewed_by'],
      'reviewed_at' => $r['reviewed_at'],
    );
  }
  return $map;
}

function studio_leads_bookings($db, $states) {
  $has = $db->query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'bookings'")->fetchColumn();
  if (!$has) return array();
  $cols = array_column($db->query('PRAGMA table_info(bookings)')->fetchAll(), 'name');
  $selEmail = in_array('email', $cols, true) ? 'email' : "'' AS email";
  $selMeet = in_array('meet_url', $cols, true) ? 'meet_url' : "'' AS meet_url";
  $rows = $db->query("SELECT id, date, slot, name, contact, $selEmail, topic, $selMeet, created_at FROM bookings ORDER BY date DESC, slot DESC LIMIT 200")->fetchAll();
  return array_map(function ($r) use ($states) {
    $extId = 'b-' . (int)$r['id'];
    $st = isset($states[$extId]) ? $states[$extId] : null;
    return array(
      'id' => (int)$r['id'],
      'ext_id' => $extId,
      'date' => (string)$r['date'],
      'slot' => (string)$r['slot'],
      'name' => (string)$r['name'],
      'contact' => (string)$r['contact'],
      'email' => (string)($r['email'] ?? ''),
      'topic' => (string)($r['topic'] ?? ''),
      'meet_url' => (string)($r['meet_url'] ?? ''),
      'created_at' => (string)$r['created_at'],
      'status' => $st ? $st['status'] : 'new',
      'deal_id' => $st ? $st['deal_id'] : null,
    );
  }, $rows);
}

function studio_do_leads($ctx) {
  $db = $ctx['db'];
  $states = studio_leads_state_map($db);
  $rawLeads = studio_leads_read_file(500);
  $leads = array_map(function ($l) use ($states) {
    $st = isset($states[$l['ext_id']]) ? $states[$l['ext_id']] : null;
    $l['status'] = $st ? $st['status'] : 'new';
    $l['deal_id'] = $st ? $st['deal_id'] : null;
    $l['reviewed_by'] = $st ? $st['reviewed_by'] : null;
    $l['reviewed_at'] = $st ? $st['reviewed_at'] : null;
    return $l;
  }, $rawLeads);
  return array(
    'leads' => $leads,
    'bookings' => studio_leads_bookings($db, $states),
    'today' => gmdate('Y-m-d', studio_now() + 10800),
  );
}

function studio_lead_ext_id_param($in) {
  $id = isset($in['ext_id']) && is_string($in['ext_id']) ? trim($in['ext_id']) : '';
  if (!preg_match('/^(?:s-[a-f0-9]{12}|b-[0-9]{1,10})$/', $id)) {
    throw new StudioError(400, 'Неверный идентификатор заявки', 'ext_id');
  }
  return $id;
}

function studio_do_lead_status($ctx) {
  $db = $ctx['db'];
  $in = $ctx['in'];
  $extId = studio_lead_ext_id_param($in);
  $status = isset($in['status']) ? (string)$in['status'] : '';
  if (!in_array($status, array('new', 'accepted', 'rejected'), true)) {
    throw new StudioError(400, 'Недопустимый статус заявки', 'status');
  }
  $st = $db->prepare('SELECT * FROM studio_lead_state WHERE ext_id = ?');
  $st->execute(array($extId));
  $old = $st->fetch();
  $oldStatus = $old ? $old['status'] : 'new';
  $now = studio_ts();
  $revBy = $status === 'new' ? null : $ctx['uid'];
  $revAt = $status === 'new' ? null : $now;
  $dealId = $old && $old['deal_id'] !== null ? (int)$old['deal_id'] : null;

  $db->prepare('INSERT OR REPLACE INTO studio_lead_state (ext_id, status, deal_id, reviewed_by, reviewed_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
    ->execute(array($extId, $status, $dealId, $revBy, $revAt, $now));
  if ($oldStatus !== $status) {
    studio_log($ctx, 'update', 'lead', null, array('ext_id' => $extId, 'status' => $oldStatus), array('ext_id' => $extId, 'status' => $status));
  }
  return array('state' => array('ext_id' => $extId, 'status' => $status, 'deal_id' => $dealId, 'reviewed_by' => $revBy, 'reviewed_at' => $revAt));
}

function studio_do_lead_to_deal($ctx) {
  $db = $ctx['db'];
  $in = $ctx['in'];
  $extId = studio_lead_ext_id_param($in);

  // Если сделка уже создана и не удалена — возвращаем без дубля.
  $st = $db->prepare('SELECT * FROM studio_lead_state WHERE ext_id = ?');
  $st->execute(array($extId));
  $state = $st->fetch();
  if ($state && $state['deal_id'] !== null) {
    $sd = $db->prepare('SELECT id, client_id FROM studio_deals WHERE id = ? AND deleted_at IS NULL');
    $sd->execute(array((int)$state['deal_id']));
    $existing = $sd->fetch();
    if ($existing) {
      return array(
        'deal' => studio_deal_full($db, (int)$existing['id']),
        'client' => studio_client_out(studio_row($db, 'studio_clients', (int)$existing['client_id'], true)),
        'state' => array('ext_id' => $extId, 'status' => $state['status'], 'deal_id' => (int)$existing['id']),
      );
    }
  }

  // Находим исходную запись (запись на консультацию или строку leads.jsonl).
  $name = '';
  $contact = '';
  $site = null;
  $source = 'Сайт';
  $notes = '';
  $dealTitle = '';

  if (strpos($extId, 'b-') === 0) {
    $bid = (int)substr($extId, 2);
    $has = $db->query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'bookings'")->fetchColumn();
    if (!$has) throw new StudioError(404, 'Запись на консультацию не найдена');
    $sb = $db->prepare('SELECT * FROM bookings WHERE id = ?');
    $sb->execute(array($bid));
    $b = $sb->fetch();
    if (!$b) throw new StudioError(404, 'Запись на консультацию не найдена');
    $name = trim((string)$b['name']);
    $contact = trim((string)$b['contact']);
    $email = isset($b['email']) ? trim((string)$b['email']) : '';
    $topic = isset($b['topic']) ? trim((string)$b['topic']) : '';
    $meet = isset($b['meet_url']) ? trim((string)$b['meet_url']) : '';
    $source = 'Консультация';
    $parts = array("Консультация: {$b['date']} в {$b['slot']} МСК");
    if ($email !== '') $parts[] = "Почта: {$email}";
    if ($meet !== '') $parts[] = "Meet: {$meet}";
    if ($topic !== '') $parts[] = "Задача: {$topic}";
    $notes = implode("\n", $parts);
    $dealTitle = $topic !== '' ? mb_substr($topic, 0, 100, 'UTF-8') : "Консультация · {$name}";
    if ($contact === '' && $email !== '') $contact = $email;
  } else {
    $found = null;
    foreach (studio_leads_read_file(1000) as $l) {
      if ($l['ext_id'] === $extId) { $found = $l; break; }
    }
    if (!$found) throw new StudioError(404, 'Заявка не найдена');
    $name = trim($found['name']);
    $contact = trim($found['contact']);
    $site = studio_ext_site($found['site'] !== '' ? $found['site'] : null);
    $offer = $found['offer'];
    $source = $offer !== '' ? mb_substr('Заявка · ' . $offer, 0, 60, 'UTF-8') : 'Заявка с сайта';
    $parts = array();
    if ($found['page'] !== '') $parts[] = 'Страница: https://nikalimp.ru' . $found['page'];
    if ($found['task'] !== '') $parts[] = $found['task'];
    $notes = mb_substr(implode("\n\n", $parts), 0, 2000, 'UTF-8');
    $dealTitle = $found['task'] !== ''
      ? mb_substr(trim(preg_replace('/\s+/u', ' ', explode("\n", $found['task'])[0])), 0, 100, 'UTF-8')
      : ($offer !== '' ? "Заявка ({$offer}) · {$name}" : "Заявка · {$name}");
  }

  $stage = studio_first_open($db);
  if (!$stage) throw new StudioError(409, 'Нет открытого этапа для сделки');
  $now = studio_ts();
  $tg = studio_lead_tg($contact);

  // Ищем клиента по Telegram или сайту, иначе создаём.
  $client = null;
  if ($tg !== null) {
    $sc = $db->prepare('SELECT * FROM studio_clients WHERE deleted_at IS NULL AND LOWER(telegram) = LOWER(?) ORDER BY id LIMIT 1');
    $sc->execute(array($tg));
    $client = $sc->fetch();
  }
  if (!$client && $site !== null) {
    $sc = $db->prepare('SELECT * FROM studio_clients WHERE deleted_at IS NULL AND LOWER(site) = LOWER(?) ORDER BY id LIMIT 1');
    $sc->execute(array($site));
    $client = $sc->fetch();
  }
  if (!$client) {
    $cname = mb_substr($name !== '' ? $name : ($contact !== '' ? $contact : 'Клиент с сайта'), 0, 120, 'UTF-8');
    $cf = array(
      'name' => $cname,
      'contact' => $tg === null && $contact !== '' ? mb_substr($contact, 0, 200, 'UTF-8') : null,
      'telegram' => $tg,
      'site' => $site,
      'source' => $source,
      'notes' => $notes !== '' ? $notes : null,
    );
    $db->prepare('INSERT INTO studio_clients (name, contact, telegram, site, source, notes, search, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      ->execute(array($cf['name'], $cf['contact'], $cf['telegram'], $cf['site'], $cf['source'], $cf['notes'], studio_client_search($cf), $ctx['uid'], $now, $now));
    $clientId = (int)$db->lastInsertId();
    studio_assign_created($ctx,$clientId);
    studio_log($ctx, 'create', 'client', $clientId, null, $cf);
    $client = studio_row($db, 'studio_clients', $clientId);
  } else {
    $clientId = (int)$client['id'];
    studio_check_client($ctx,$clientId);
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

  $oldStatus = $state ? $state['status'] : 'new';
  $db->prepare("INSERT OR REPLACE INTO studio_lead_state (ext_id, status, deal_id, reviewed_by, reviewed_at, updated_at) VALUES (?, 'accepted', ?, ?, ?, ?)")
    ->execute(array($extId, $dealId, $ctx['uid'], $now, $now));
  studio_log($ctx, 'update', 'lead', null, array('ext_id' => $extId, 'status' => $oldStatus), array('ext_id' => $extId, 'status' => 'accepted', 'deal_id' => $dealId));

  return array(
    'deal' => studio_deal_full($db, $dealId),
    'client' => studio_client_out($client),
    'state' => array('ext_id' => $extId, 'status' => 'accepted', 'deal_id' => $dealId),
  );
}
