<?php
// Внутренние функции. Доступ из HTTP только через studio_handle.
if (!defined('STUDIO_SCHEMA')) { http_response_code(404); exit; }

function studio_work_schema($db) {
  $db->exec("CREATE TABLE IF NOT EXISTS studio_tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT, client_id INTEGER NOT NULL REFERENCES studio_clients(id),
    deal_id INTEGER REFERENCES studio_deals(id), owner_id INTEGER REFERENCES users(id),
    title TEXT NOT NULL, description TEXT NOT NULL, due TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open', version INTEGER NOT NULL DEFAULT 1,
    report_date TEXT, reviewed_by INTEGER, sent_by INTEGER, sent_at TEXT, channel TEXT,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE(client_id, report_date))");
  $db->exec('CREATE INDEX IF NOT EXISTS studio_tasks_due ON studio_tasks(status,due,owner_id)');
  $db->exec("CREATE TABLE IF NOT EXISTS studio_task_statuses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'open',
    position INTEGER NOT NULL,
    archived_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )");
  if (!(int)$db->query('SELECT COUNT(*) FROM studio_task_statuses')->fetchColumn()) {
    $at = studio_ts();
    $seed = array(
      array('open', 'К выполнению', 'open', 0),
      array('doing', 'В работе', 'open', 1),
      array('waiting', 'Ждём ответа', 'open', 2),
      array('done', 'Готово', 'closed', 3),
    );
    $ins = $db->prepare('INSERT INTO studio_task_statuses(code,title,kind,position,created_at,updated_at) VALUES(?,?,?,?,?,?)');
    foreach ($seed as $row) $ins->execute(array($row[0], $row[1], $row[2], $row[3], $at, $at));
  }
  // Сохраняем исходные записи в корзине. Любая ручная правка защищает сделку.
  $rows = $db->query("SELECT id FROM studio_deals d WHERE ext_key LIKE 'nikitos:%'
    AND created_by=0 AND deleted_at IS NULL AND owner_id IS NULL AND outcome IS NULL
    AND NOT EXISTS (SELECT 1 FROM studio_audit a WHERE a.entity='deal' AND a.entity_id=d.id AND actor_role!='nikitos')")->fetchAll();
  foreach ($rows as $row) {
    $at = studio_ts();
    $db->prepare('UPDATE studio_deals SET deleted_at=?,updated_at=? WHERE id=?')->execute(array($at,$at,$row['id']));
    studio_audit_write($db,null,'nikitos','delete','deal',(int)$row['id'],null,array('deleted_at'=>$at,'reason'=>'project_import'),null);
  }
}

function studio_work_date($v) {
  return is_string($v) && preg_match('/^\d{4}-\d{2}-\d{2}$/D',$v)
    && checkdate((int)substr($v,5,2),(int)substr($v,8,2),(int)substr($v,0,4));
}

function studio_weekly_task($db,$cid,$site) {
  if (!$site || !preg_match('/^[a-z0-9.-]+$/D',$site) || strpos($site,'..')!==false) return;
  $file = ACC_DIR.'/reports/projects/'.$site.'.json';
  $list = is_file($file) ? json_decode((string)@file_get_contents($file),true) : null;
  if (!is_array($list)) return;
  $today = gmdate('Y-m-d', studio_now()+10800);
  // Compute the Sunday of the Moscow calendar week independently of PHP's timezone.
  $day = strtotime($today.' 00:00 UTC');
  $week = gmdate('Y-m-d',$day - (int)gmdate('w',$day)*86400);
  foreach ($list as $r) {
    if (($r['source']??null)!=='weekly' || ($r['date']??null)!==$week || studio_ext_site($r['host']??null)!==$site) continue;
    $check=$db->prepare('SELECT id FROM studio_tasks WHERE client_id=? AND report_date=?');
    $check->execute(array($cid,$week));
    if ($check->fetchColumn()) return;
    $staff=studio_staff($db);
    $managers=array_values(array_filter($staff,function($u){return $u['role']==='manager';}));
    $owner=count($managers)===1 ? $managers[0]['id'] : null;
    // Преемственность отчётов при изменении роли сотрудника.
    $last=$db->prepare('SELECT owner_id FROM studio_tasks WHERE client_id=? AND report_date IS NOT NULL AND owner_id IS NOT NULL ORDER BY report_date DESC LIMIT 1');
    $last->execute([$cid]);
    $previous=(int)$last->fetchColumn();
    if (in_array($previous,array_column($staff,'id'),true)) $owner=$previous;
    $summary=array('Отчёт за '.studio_ext_str($r['period']??$week,100));
    foreach (array_slice((array)($r['summary']??array()),0,5) as $line) {
      if (is_string($line)) $summary[]=studio_ext_str($line,600);
    }
    $at=studio_ts();
    $due=gmdate('Y-m-d',strtotime($week.' UTC')+86400);
    $db->prepare('INSERT INTO studio_tasks(client_id,owner_id,title,description,due,report_date,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)')
      ->execute(array($cid,$owner,'Проверить и отправить отчёт · '.$site,implode("\n",$summary),$due,$week,$at,$at));
    studio_audit_write($db,null,'nikitos','create','task',(int)$db->lastInsertId(),null,array('client_id'=>$cid,'report_date'=>$week,'owner_id'=>$owner),null);
    return;
  }
}

function studio_task_statuses_list($db) {
  $rows = $db->query('SELECT s.*, (SELECT COUNT(*) FROM studio_tasks t JOIN studio_clients c ON c.id=t.client_id WHERE c.deleted_at IS NULL AND t.status=s.code) AS tasks
    FROM studio_task_statuses s ORDER BY s.archived_at IS NOT NULL, s.position, s.id')->fetchAll(PDO::FETCH_ASSOC);
  foreach ($rows as &$r) {
    $r['id'] = (int)$r['id'];
    $r['position'] = (int)$r['position'];
    $r['tasks'] = (int)$r['tasks'];
  }
  unset($r);
  return $rows;
}

function studio_task_active_codes($db, $openOnly = false) {
  $sql = 'SELECT code FROM studio_task_statuses WHERE archived_at IS NULL' . ($openOnly ? " AND kind='open'" : '') . ' ORDER BY position, id';
  return $db->query($sql)->fetchAll(PDO::FETCH_COLUMN);
}

function studio_do_task_statuses($ctx) {
  return array('statuses' => studio_task_statuses_list($ctx['db']));
}

function studio_do_task_status_save($ctx) {
  $db = $ctx['db']; $in = $ctx['in'];
  $id = studio_id($in, 'id', false);
  $title = studio_text($in, 'title', 'Название статуса', 1, 40);
  $at = studio_ts();
  if ($id) {
    $st = $db->prepare('SELECT * FROM studio_task_statuses WHERE id=?');
    $st->execute(array($id));
    $old = $st->fetch(PDO::FETCH_ASSOC);
    if (!$old) throw new StudioError(404, 'Статус не найден');
    $db->prepare('UPDATE studio_task_statuses SET title=?, updated_at=? WHERE id=?')->execute(array($title, $at, $id));
    studio_log($ctx, 'update', 'task_status', $id, array('title' => $old['title']), array('title' => $title));
  } else {
    $closedPos = $db->query("SELECT MIN(position) FROM studio_task_statuses WHERE archived_at IS NULL AND kind='closed'")->fetchColumn();
    $pos = $closedPos !== false && $closedPos !== null ? (int)$closedPos : (int)$db->query('SELECT COALESCE(MAX(position),-1)+1 FROM studio_task_statuses')->fetchColumn();
    if ($closedPos !== false && $closedPos !== null) {
      $db->prepare('UPDATE studio_task_statuses SET position=position+1 WHERE archived_at IS NULL AND position>=?')->execute(array($pos));
    }
    $code = 's_' . substr(bin2hex(random_bytes(4)), 0, 8);
    $db->prepare("INSERT INTO studio_task_statuses(code,title,kind,position,created_at,updated_at) VALUES(?,?,'open',?,?,?)")
      ->execute(array($code, $title, $pos, $at, $at));
    $id = (int)$db->lastInsertId();
    studio_log($ctx, 'create', 'task_status', $id, null, array('code' => $code, 'title' => $title));
  }
  return array('id' => $id, 'statuses' => studio_task_statuses_list($db));
}

function studio_do_task_status_reorder($ctx) {
  $db = $ctx['db'];
  $ids = isset($ctx['in']['ids']) && is_array($ctx['in']['ids']) ? array_map('intval', $ctx['in']['ids']) : null;
  if (!$ids) throw new StudioError(400, 'Передайте порядок статусов', 'ids');
  $active = array_map('intval', $db->query('SELECT id FROM studio_task_statuses WHERE archived_at IS NULL ORDER BY position, id')->fetchAll(PDO::FETCH_COLUMN));
  $sortedIn = $ids; $sortedAct = $active;
  sort($sortedIn); sort($sortedAct);
  if ($sortedIn !== $sortedAct) throw new StudioError(400, 'Список статусов устарел. Обновите страницу', 'ids');
  $at = studio_ts();
  $upd = $db->prepare('UPDATE studio_task_statuses SET position=?, updated_at=? WHERE id=?');
  foreach (array_values($ids) as $i => $sid) $upd->execute(array($i, $at, $sid));
  studio_log($ctx, 'update', 'task_status', 0, array('order' => $active), array('order' => array_values($ids)));
  return array('statuses' => studio_task_statuses_list($db));
}

function studio_do_task_status_archive($ctx) {
  $db = $ctx['db'];
  $id = studio_id($ctx['in'], 'id');
  $st = $db->prepare('SELECT * FROM studio_task_statuses WHERE id=?');
  $st->execute(array($id));
  $row = $st->fetch(PDO::FETCH_ASSOC);
  if (!$row) throw new StudioError(404, 'Статус не найден');
  if ($row['archived_at']) return array('statuses' => studio_task_statuses_list($db));
  if ($row['kind'] === 'closed') throw new StudioError(400, 'Статус для завершённых задач нельзя убрать в архив');
  $openCount = (int)$db->query("SELECT COUNT(*) FROM studio_task_statuses WHERE archived_at IS NULL AND kind='open'")->fetchColumn();
  if ($openCount <= 1) throw new StudioError(400, 'Должен остаться хотя бы один открытый статус');
  $cnt = $db->prepare('SELECT COUNT(*) FROM studio_tasks t JOIN studio_clients c ON c.id=t.client_id WHERE c.deleted_at IS NULL AND t.status=?');
  $cnt->execute(array($row['code']));
  if ((int)$cnt->fetchColumn() > 0) throw new StudioError(409, 'Сначала перенесите задачи из этого статуса');
  $at = studio_ts();
  $db->prepare('UPDATE studio_task_statuses SET archived_at=?, updated_at=? WHERE id=?')->execute(array($at, $at, $id));
  studio_log($ctx, 'update', 'task_status', $id, array('archived_at' => null), array('archived_at' => $at));
  return array('statuses' => studio_task_statuses_list($db));
}

function studio_do_task_status_restore($ctx) {
  $db = $ctx['db'];
  $id = studio_id($ctx['in'], 'id');
  $st = $db->prepare('SELECT * FROM studio_task_statuses WHERE id=?');
  $st->execute(array($id));
  $row = $st->fetch(PDO::FETCH_ASSOC);
  if (!$row) throw new StudioError(404, 'Статус не найден');
  if (!$row['archived_at']) return array('statuses' => studio_task_statuses_list($db));
  $pos = (int)$db->query('SELECT COALESCE(MAX(position),-1)+1 FROM studio_task_statuses WHERE archived_at IS NULL')->fetchColumn();
  $at = studio_ts();
  $db->prepare('UPDATE studio_task_statuses SET archived_at=NULL, position=?, updated_at=? WHERE id=?')->execute(array($pos, $at, $id));
  studio_log($ctx, 'update', 'task_status', $id, array('archived_at' => $row['archived_at']), array('archived_at' => null));
  return array('statuses' => studio_task_statuses_list($db));
}

function studio_do_task_move($ctx) {
  $db = $ctx['db']; $in = $ctx['in'];
  $id = studio_id($in, 'id');
  $st = $db->prepare('SELECT * FROM studio_tasks WHERE id=?');
  $st->execute(array($id));
  $old = $st->fetch(PDO::FETCH_ASSOC);
  if (!$old) throw new StudioError(404, 'Задача не найдена');
  if (($in['version'] ?? null) !== (int)$old['version']) throw new StudioError(409, 'Задачу изменили. Обновите список');
  if (!empty($old['report_date'])) throw new StudioError(400, 'Статус отчёта меняется в карточке отчёта');
  $status = trim((string)($in['status'] ?? ''));
  $allowed = studio_task_active_codes($db);
  if (!in_array($status, $allowed, true)) throw new StudioError(400, 'Недопустимый статус', 'status');
  if ($old['status'] === $status) return array('id' => $id, 'version' => (int)$old['version'], 'status' => $status);
  $at = studio_ts();
  $db->prepare('UPDATE studio_tasks SET status=?, version=version+1, updated_at=? WHERE id=?')->execute(array($status, $at, $id));
  studio_log($ctx, 'move', 'task', $id, array('status' => $old['status']), array('status' => $status));
  return array('id' => $id, 'version' => (int)$old['version'] + 1, 'status' => $status);
}

function studio_do_tasks($ctx) {
  $db=$ctx['db'];
  $clients=$db->query('SELECT id,name,site,ext_json FROM studio_clients WHERE deleted_at IS NULL ORDER BY name')->fetchAll(PDO::FETCH_ASSOC);
  foreach ($clients as &$c) {
    $ext=json_decode((string)$c['ext_json'],true);
    $c['weekly']=!empty($ext['weekly']);
    $c['project']=$ext['site']??$c['site'];
    $c['stage']=$ext['stage']['title']??null;
    unset($c['ext_json']);
  }
  unset($c);
  $deals=$db->query('SELECT id,client_id,title FROM studio_deals WHERE deleted_at IS NULL ORDER BY title')->fetchAll(PDO::FETCH_ASSOC);
  $tasks=$db->query("SELECT t.* FROM studio_tasks t JOIN studio_clients c ON c.id=t.client_id
    WHERE c.deleted_at IS NULL ORDER BY t.status IN ('done','sent'),t.due,t.id")->fetchAll(PDO::FETCH_ASSOC);
  return array('tasks'=>$tasks,'clients'=>$clients,'deals'=>$deals,'statuses'=>studio_task_statuses_list($db),'today'=>gmdate('Y-m-d',studio_now()+10800));
}

function studio_do_task_save($ctx) {
  $db=$ctx['db']; $in=$ctx['in']; $id=studio_id($in,'id',false);
  $old=null;
  if ($id) {
    $st=$db->prepare('SELECT * FROM studio_tasks WHERE id=?');
    $st->execute(array($id)); $old=$st->fetch(PDO::FETCH_ASSOC);
    if (!$old) throw new StudioError(404,'Задача не найдена');
    if (($in['version']??null)!==(int)$old['version']) throw new StudioError(409,'Задачу изменили. Обновите список');
  }
  $cid=studio_id($in,'client_id');
  studio_row($db,'studio_clients',$cid);
  if ($old && (int)$old['client_id']!==$cid) throw new StudioError(400,'Клиента задачи менять нельзя');
  $deal=studio_id($in,'deal_id',false);
  if ($deal && (int)studio_row($db,'studio_deals',$deal)['client_id']!==$cid) throw new StudioError(400,'Сделка другого клиента');
  $owner=studio_id($in,'owner_id');
  if (!in_array($owner,array_column(studio_staff($db),'id'),true)) throw new StudioError(400,'Выберите сотрудника студии');
  $due=$in['due']??null;
  if (!studio_work_date($due)) throw new StudioError(400,'Укажите дату срока');
  $status=$in['status']??'open';
  $report=!empty($old['report_date']);
  $allowed=$report?array('open','doing','reviewed','sent'):studio_task_active_codes($db);
  if (!$report && $old && !in_array($old['status'], $allowed, true)) $allowed[] = $old['status'];
  if (!in_array($status,$allowed,true)) throw new StudioError(400,'Недопустимый статус');
  $title=studio_text($in,'title','Задача',1,160);
  $desc=studio_text($in,'description','Описание',1,6000,true);
  $at=studio_ts(); $uid=$ctx['uid'];
  $reviewer=null; $sent=null; $channel=null;
  if ($report) {
    if ($old['status']==='sent') throw new StudioError(409,'Отправку уже отметили');
    if ($status==='reviewed') $reviewer=$uid;
    if ($status==='sent') {
      if ($old['status']!=='reviewed' || $old['description']!==$desc || $old['title']!==$title)
        throw new StudioError(409,'Сначала проверьте и сохраните текст отчёта');
      $reviewer=$old['reviewed_by']; $sent=$uid;
      $channel=studio_text($in,'channel','Канал отправки',1,80);
    }
  }
  $fields=array('client_id'=>$cid,'deal_id'=>$deal,'owner_id'=>$owner,'title'=>$title,'description'=>$desc,
    'due'=>$due,'status'=>$status,'reviewed_by'=>$reviewer,'sent_by'=>$sent,'sent_at'=>$sent?$at:null,'channel'=>$channel,'updated_at'=>$at);
  $keys=array_keys($fields);
  if ($id) {
    $db->prepare('UPDATE studio_tasks SET '.implode('=?,',$keys).'=?,version=version+1 WHERE id=?')
      ->execute(array_merge(array_values($fields),array($id)));
  } else {
    $db->prepare('INSERT INTO studio_tasks('.implode(',',$keys).',created_at) VALUES('.str_repeat('?,',count($keys)).'?)')
      ->execute(array_merge(array_values($fields),array($at)));
    $id=(int)$db->lastInsertId();
  }
  studio_log($ctx,$old?'update':'create','task',$id,$old,$fields);
  return array('id'=>$id);
}
