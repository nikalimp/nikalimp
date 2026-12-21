<?php
// Назначение клиента независимо от исполнителя задачи. Доступ к общему проекту есть у всей команды.
function studio_access_schema($db) {
  $db->exec('CREATE TABLE IF NOT EXISTS studio_assignment (
    client_id INTEGER PRIMARY KEY REFERENCES studio_clients(id),
    manager_id INTEGER NOT NULL REFERENCES users(id))');
}

function studio_do_client_assign($ctx) {
  $db = $ctx['db'];
  $id = studio_id($ctx['in'], 'client_id');
  $client = studio_row($db, 'studio_clients', $id);
  if ($client['ext_key'] === 'nikitos:internal') throw new StudioError(400, 'Общий проект команды');
  $uid = studio_id($ctx['in'], 'manager_id', false);
  if ($uid && (array_column(studio_staff($db), 'role', 'id')[$uid] ?? null) !== 'manager') {
    throw new StudioError(400, 'Выберите менеджера');
  }
  $old = $db->query("SELECT manager_id FROM studio_assignment WHERE client_id=$id")->fetchColumn();
  $db->prepare('DELETE FROM studio_assignment WHERE client_id=?')->execute([$id]);
  if ($uid) $db->prepare('INSERT INTO studio_assignment VALUES(?,?)')->execute([$id,$uid]);
  studio_log($ctx,'update','client',$id,['manager_id'=>$old ?: null],['manager_id'=>$uid]);
  return ['manager_id'=>$uid];
}

function studio_client_scope($uid) {
  $uid = (int)$uid;
  return "deleted_at IS NULL AND (ext_key='nikitos:internal' OR id IN
    (SELECT client_id FROM studio_assignment WHERE manager_id=$uid))";
}

// Представления живут только в пределах одного чтения. Вложенные запросы и счётчики
// используют ту же выборку. Откат снимает представления и при исключении.
function studio_scoped_read($db, $uid, $read) {
  $uid = (int)$uid;
  $db->exec('SAVEPOINT studio_read');
  try {
    $db->exec('CREATE TEMP VIEW studio_clients AS SELECT * FROM main.studio_clients WHERE '.studio_client_scope($uid));
    $db->exec('CREATE TEMP VIEW studio_deals AS SELECT * FROM main.studio_deals WHERE client_id IN (SELECT id FROM temp.studio_clients)');
    $db->exec("CREATE TEMP VIEW studio_calls AS SELECT * FROM main.studio_calls
      WHERE client_id IN (SELECT id FROM temp.studio_clients) OR ($uid>0 AND client_id IS NULL AND created_by=$uid AND deal_id IS NULL)");
    $db->exec('CREATE TEMP VIEW studio_tasks AS SELECT * FROM main.studio_tasks t
      WHERE client_id IN (SELECT id FROM temp.studio_clients)
      AND NOT EXISTS (SELECT 1 FROM main.studio_call_tasks ct JOIN main.studio_calls c ON c.id=ct.call_id
        WHERE ct.task_id=t.id AND c.id NOT IN (SELECT id FROM temp.studio_calls))');
    $db->exec('CREATE TEMP VIEW studio_call_tasks AS SELECT * FROM main.studio_call_tasks
      WHERE task_id IN (SELECT id FROM temp.studio_tasks) AND call_id IN (SELECT id FROM temp.studio_calls)');
    $db->exec('CREATE TEMP VIEW studio_signals AS SELECT * FROM main.studio_signals
      WHERE deal_id IS NULL OR deal_id IN (SELECT id FROM temp.studio_deals)');
    return $read();
  } finally {
    $db->exec('ROLLBACK TO studio_read');
    $db->exec('RELEASE studio_read');
  }
}

function studio_check_client($ctx, $cid) {
  if ($ctx['role'] !== 'manager') return;
  $q = $ctx['db']->prepare('SELECT 1 FROM studio_clients WHERE id=? AND '.studio_client_scope($ctx['uid']));
  $q->execute([$cid]);
  if (!$q->fetchColumn()) throw new StudioError(404,'Запись не найдена');
}

function studio_assign_created($ctx,$id) {
  if ($ctx['role'] === 'manager') {
    $ctx['db']->prepare('INSERT INTO studio_assignment VALUES(?,?)')->execute([$id,$ctx['uid']]);
  }
}

// Вызов внутри BEGIN IMMEDIATE до любой записи. Проверяем и старый объект, и целевые связи.
function studio_check_write($ctx,$action) {
  $db = $ctx['db'];
  $in = $ctx['in'];
  $targets = ['client_save'=>'studio_clients','deal_save'=>'studio_deals','deal_move'=>'studio_deals',
    'task_save'=>'studio_tasks','task_move'=>'studio_tasks','call_save'=>'studio_calls',
    'call_task_add'=>'studio_calls','signal_status'=>'studio_signals','signal_to_deal'=>'studio_signals'];
  studio_scoped_read($db,$ctx['uid'],function() use ($db,$in,$targets,$action) {
    $checks = ['client_id'=>'studio_clients','deal_id'=>'studio_deals'];
    if (isset($targets[$action])) $checks[$action==='call_task_add'?'call_id':'id']=$targets[$action];
    foreach ($checks as $key=>$table) {
      $id=studio_id($in,$key,false);
      if (!$id) continue;
      $q=$db->prepare("SELECT 1 FROM temp.$table WHERE id=?");
      $q->execute([$id]);
      if (!$q->fetchColumn()) throw new StudioError(404,'Запись не найдена');
    }
    if (in_array($action,['lead_status','lead_to_deal'],true)) {
      $q=$db->prepare('SELECT 1 FROM studio_lead_state WHERE ext_id=? AND deal_id IS NOT NULL
        AND deal_id NOT IN (SELECT id FROM temp.studio_deals)');
      $q->execute([studio_lead_ext_id_param($in)]);
      if ($q->fetchColumn()) throw new StudioError(404,'Запись не найдена');
    }
  });
}

function studio_manager_read($ctx,$action) {
  return studio_scoped_read($ctx['db'],$ctx['uid'],function() use ($ctx,$action) {
    $result=call_user_func('studio_do_'.$action,$ctx);
    if ($action==='leads') {
      $visible=array_flip($ctx['db']->query('SELECT id FROM temp.studio_deals')->fetchAll(PDO::FETCH_COLUMN));
      foreach (['leads','bookings'] as $key) {
        $result[$key]=array_values(array_filter($result[$key],function($row) use ($visible) {
          return !$row['deal_id'] || isset($visible[$row['deal_id']]);
        }));
      }
    }
    return $result;
  });
}
