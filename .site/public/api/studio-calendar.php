<?php
if (!defined('STUDIO_SCHEMA')) { http_response_code(404); exit; }

function studio_calendar_schema($db) {
  $db->exec("CREATE TABLE IF NOT EXISTS studio_agenda (
    id INTEGER PRIMARY KEY AUTOINCREMENT, meeting TEXT NOT NULL, author INTEGER NOT NULL REFERENCES users(id),
    body TEXT NOT NULL, created_at TEXT NOT NULL)");
  $db->exec('CREATE INDEX IF NOT EXISTS studio_agenda_day ON studio_agenda(meeting,id)');
}

function studio_meeting($date) {
  return studio_work_date($date) && $date >= '2026-12-21'
    && in_array(gmdate('N', strtotime($date.' UTC')), array('1','5'), true);
}

function studio_do_agenda_add($ctx) {
  $day = $ctx['in']['meeting'] ?? '';
  if (!studio_meeting($day)) throw new StudioError(400,'Выберите понедельник или пятницу');
  $body = studio_text($ctx['in'],'body','Комментарий',1,2000,true);
  $db = $ctx['db'];
  $db->prepare('INSERT INTO studio_agenda(meeting,author,body,created_at) VALUES (?,?,?,?)')
    ->execute(array($day,$ctx['uid'],$body,studio_ts()));
  $id = (int)$db->lastInsertId();
  studio_log($ctx,'create','agenda',$id,null,array('meeting'=>$day));
  return array('id'=>$id);
}

function studio_agenda_rules($db) {
  return json_decode((string)$db->query("SELECT v FROM studio_meta WHERE k='agenda_rules'")->fetchColumn(),true) ?: array();
}

function studio_do_agenda_rules($ctx) {
  $rules = $ctx['in']['statuses'] ?? null;
  if (!is_array($rules)) throw new StudioError(400,'Выберите статусы задач');
  $db = $ctx['db'];
  $valid = array_merge(studio_task_active_codes($db, true), array('reviewed'));
  foreach ($rules as $status) {
    if (!in_array($status,$valid,true)) throw new StudioError(400,'Неизвестный статус');
  }
  $rules = array_values(array_unique($rules));
  $old = studio_agenda_rules($db);
  $db->prepare("INSERT OR REPLACE INTO studio_meta(k,v) VALUES ('agenda_rules',?)")->execute(array(json_encode($rules)));
  studio_log($ctx,'update','agenda_rules',0,$old,$rules);
  return array('statuses'=>$rules);
}

// Only intervals in Unix seconds. A missing calendar must never appear free.
function studio_busy($now) {
  $data = json_decode((string)@file_get_contents(ACC_DIR.'/studio-busy.json'),true);
  if (!is_array($data) || !is_int($data['at']??null) || $data['at']>$now+300 || $now-$data['at']>7200
    || !is_int($data['from']??null) || !is_int($data['to']??null) || $data['from'] >= $data['to']) return null;
  $people = array();
  foreach (array(0,1) as $i) {
    $busy = $data['people'][$i] ?? null;
    $slots = null;
    if (is_array($busy)) {
      $slots = array();
      foreach ($busy as $interval) {
        if (!is_array($interval) || !is_numeric($interval[0]??null) || !is_numeric($interval[1]??null)
          || $interval[1]<=$interval[0]) { $slots=null; break; }
        $slots[] = array((int)$interval[0],(int)$interval[1]);
      }
    }
    $people[] = $slots;
  }
  return array('at'=>$data['at'],'from'=>$data['from'],'to'=>$data['to'],'people'=>$people);
}

function studio_do_calendar($ctx) {
  $db = $ctx['db'];
  $now = studio_now();
  $today = gmdate('Y-m-d',$now+10800);
  $meeting = $ctx['in']['meeting'] ?? null;
  if ($meeting === null) {
    $day = strtotime(max($today,'2026-12-21').' UTC');
    while (!studio_meeting(gmdate('Y-m-d',$day)) || $day+9*3600 <= $now) $day+=86400;
    $meeting = gmdate('Y-m-d',$day);
  }
  if (!studio_meeting($meeting)) throw new StudioError(400,'Нет планёрки на эту дату');
  $notes = $db->prepare('SELECT id,author,body,created_at FROM studio_agenda WHERE meeting=? ORDER BY id');
  $notes->execute(array($meeting));
  $rules = studio_agenda_rules($db);
  $tasks = array();
  if ($rules && $meeting >= $today) {
    $q = $db->prepare("SELECT t.id,t.title,t.due,t.status,t.owner_id,t.client_id,c.name AS client
      FROM studio_tasks t JOIN studio_clients c ON c.id=t.client_id WHERE c.deleted_at IS NULL
      AND t.due<=? AND t.status IN (".implode(',',array_fill(0,count($rules),'?')).") ORDER BY t.due,t.id");
    $q->execute(array_merge(array($meeting),$rules));
    $tasks = $q->fetchAll(PDO::FETCH_ASSOC);
  }
  $calls = array();
  $cq = $db->prepare('SELECT c.id, c.title, c.duration_sec, c.source, c.recording_url, c.summary,
      (SELECT COUNT(*) FROM studio_call_tasks ct WHERE ct.call_id = c.id) AS task_count
    FROM studio_calls c WHERE c.deleted_at IS NULL AND c.call_date = ? ORDER BY c.id DESC');
  $cq->execute(array($meeting));
  foreach ($cq->fetchAll(PDO::FETCH_ASSOC) as $row) {
    $calls[] = array(
      'id' => (int)$row['id'],
      'title' => $row['title'],
      'duration_sec' => $row['duration_sec'] !== null ? (int)$row['duration_sec'] : null,
      'source' => $row['source'],
      'recording_url' => $row['recording_url'],
      'summary' => $row['summary'],
      'task_count' => (int)$row['task_count'],
    );
  }
  return array('today'=>$today,'meeting'=>$meeting,'busy'=>studio_busy($now),'notes'=>$notes->fetchAll(PDO::FETCH_ASSOC),
    'statuses'=>$rules,'tasks'=>$tasks,'calls'=>$calls);
}
