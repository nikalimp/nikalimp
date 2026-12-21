<?php
// Тесты Студии (specs/studio.md §12–13): роли, права, журнал, этапы, сделки, клиенты, сессия, запросы.
// Запуск: node scripts/php-tests.mjs (из npm run check). Каждый тест — на чистой временной базе.
error_reporting(E_ALL);
ini_set('display_errors', '1');

$tmpRoot = sys_get_temp_dir() . '/studio-test-' . bin2hex(random_bytes(4));
mkdir($tmpRoot . '/account', 0700, true);
define('ACC_DIR', $tmpRoot . '/account');
define('LEADS_DIR', $tmpRoot . '/leads');

require __DIR__ . '/../public/api/account-lib.php';
require __DIR__ . '/../public/api/admin-lib.php';
require __DIR__ . '/../public/api/reports.php';

$GLOBALS['T_PASS'] = 0;
$GLOBALS['T_FAIL'] = array();
function ok($cond, $name) {
  if ($cond) { $GLOBALS['T_PASS']++; return; }
  $GLOBALS['T_FAIL'][] = $name;
  fwrite(STDERR, "  ✗ $name\n");
}
function eq($a, $b, $name) {
  ok($a === $b, $name . ' (ожидали ' . json_encode($b, JSON_UNESCAPED_UNICODE) . ', получили ' . json_encode($a, JSON_UNESCAPED_UNICODE) . ')');
}

/** Чистая база и роли. Пользователи: 1 — Ник (admin), 2 — Алёна (manager), 3 — клиент. */
function fresh($roles = null) {
  $f = ACC_DIR . '/account.sqlite';
  foreach (array($f, $f . '-wal', $f . '-shm') as $x) if (is_file($x)) unlink($x);
  @unlink(ACC_DIR . '/roles.json');
  studio_reset_cache();
  $db = acc_db(true);
  $now = gmdate('c');
  foreach (array(array('100', 'Ник'), array('200', 'Алёна'), array('300', 'Клиент')) as $r) {
    $db->prepare('INSERT INTO users (tg_id, tg_name, created_at) VALUES (?, ?, ?)')->execute(array($r[0], $r[1], $now));
  }
  if ($roles === null) $roles = array('100' => 'admin', '200' => 'manager');
  if ($roles !== false) write_roles(array('v' => 1, 'updatedAt' => '2026-12-17T10:00:00Z', 'roles' => $roles));
  studio_db($db);
  return $db;
}
function write_roles($data) {
  file_put_contents(ACC_DIR . '/roles.json', is_string($data) ? $data : json_encode($data));
  studio_reset_cache();
}
function user($db, $id) {
  $st = $db->prepare('SELECT * FROM users WHERE id = ?');
  $st->execute(array($id));
  return $st->fetch();
}
/** Вызов действия от имени пользователя: [код, ответ]. */
function call($db, $uid, $a, $in = array(), $method = null) {
  $u = $uid ? user($db, $uid) : null;
  $spec = studio_actions();
  if ($method === null) $method = isset($spec[$a]) ? $spec[$a][0] : 'GET';
  return studio_handle($db, $u, $method, $a, $in, '203.0.113.7');
}
function audit_rows($db, $where = '1') {
  return $db->query('SELECT * FROM studio_audit WHERE ' . $where . ' ORDER BY id')->fetchAll();
}
function stage_id($db, $title) {
  $st = $db->prepare('SELECT id FROM studio_stages WHERE title = ?');
  $st->execute(array($title));
  return (int)$st->fetchColumn();
}
function mk_client($db, $name = 'Альфа', $uid = 2) {
  list($c, $r) = call($db, $uid, 'client_save', array('name' => $name, 'telegram' => '@alfa_ru', 'site' => 'https://Alfa.ru/', 'source' => 'сайт'));
  if ($c !== 200) throw new Exception('client_save ' . $c . ' ' . json_encode($r, JSON_UNESCAPED_UNICODE));
  return $r['client'];
}
function mk_deal($db, $clientId, $title = 'Сайт', $stage = 'Лид', $uid = 2) {
  list($c, $r) = call($db, $uid, 'deal_save', array('client_id' => $clientId, 'title' => $title, 'amount' => 50000, 'stage_id' => stage_id($db, $stage)));
  if ($c !== 200) throw new Exception('deal_save ' . $c . ' ' . json_encode($r, JSON_UNESCAPED_UNICODE));
  return $r['deal'];
}

$tests = array();

$tests['Клиенты по назначению и отзыв доступа'] = function () {
  $db=fresh(['100'=>'admin','200'=>'manager','300'=>'manager']);
  $cid=mk_client($db)['id'];
  $deal=mk_deal($db,$cid);
  $task=['client_id'=>$cid,'owner_id'=>3,'title'=>'Проверка','description'=>'Описание','due'=>'2026-12-21'];
  $tid=call($db,2,'task_save',$task)[1]['id'];
  $record=['title'=>'Встреча','call_date'=>'2026-12-21','client_id'=>$cid];
  $rid=call($db,2,'call_save',$record)[1]['id'];
  $grant=['client_id'=>$cid,'manager_id'=>3];
  eq(call($db,3,'client_assign',$grant)[0],403,'самоназначение запрещено');
  eq(call($db,3,'tasks')[1]['tasks'],[],'ответственный не получает доступ автоматически');
  eq(call($db,1,'client_assign',$grant)[0],200,'смена менеджера');
  eq(call($db,3,'client',['id'=>$cid])[0],200,'новый менеджер');
  foreach (['client'=>$cid,'deal'=>$deal['id'],'call'=>$rid,'client_save'=>$cid,'deal_move'=>$deal['id'],'call_save'=>$rid,'task_move'=>$tid,'task_save'=>$tid] as $action=>$id) {
    eq(call($db,2,$action,['id'=>$id])[0],404,$action);
  }
  eq(call($db,2,'call_task_add',['call_id'=>$rid]+$task)[0],404,'задача из скрытой записи');
  eq(call($db,2,'task_save',$task)[0],404,'новая задача чужому клиенту');
  eq(call($db,2,'board')[1]['deals'],[],'скрытая сделка');
  eq(call($db,2,'calendar',['meeting'=>'2026-12-21'])[1]['calls'],[],'календарь');
  eq(call($db,2,'calls')[1]['clients'],[],'справочник клиентов');
  eq(call($db,2,'tasks')[1]['tasks'],[],'задачи');
  eq(call($db,1,'client_assign',['client_id'=>$cid,'manager_id'=>null])[0],200,'отзыв');
  eq(call($db,3,'client',['id'=>$cid])[0],404,'бывший менеджер');
  eq(call($db,1,'client',['id'=>$cid])[0],200,'администратор сохраняет доступ');
};

// --- Роли ------------------------------------------------------------------------------------------------
$tests['роли: верный файл даёт роль по tg_id'] = function () {
  $db = fresh();
  eq(studio_role(user($db, 1)), 'admin', 'Ник — admin');
  eq(studio_role(user($db, 2)), 'manager', 'Алёна — manager');
  eq(studio_role(user($db, 3)), 'client', 'клиент — client');
  eq(studio_role(null), 'client', 'гость — client');
};
$tests['роли: плохой файл — у всех client и запись roles_invalid'] = function () {
  $cases = array(
    'нет файла' => false,
    'битый JSON' => '{oops',
    'v не 1' => array('v' => 2, 'roles' => array('100' => 'admin')),
    'roles не объект' => array('v' => 1, 'roles' => 'admin'),
  );
  foreach ($cases as $name => $data) {
    $db = fresh(false);
    if ($data !== false) write_roles($data);
    eq(studio_role(user($db, 1)), 'client', $name);
    if ($data !== false) ok(count(audit_rows($db, "action = 'roles_invalid'")) === 1, "$name: запись roles_invalid");
  }
  // запись roles_invalid не чаще раза в час
  $db = fresh(false);
  write_roles('{oops');
  studio_role(user($db, 1));
  studio_reset_cache();
  studio_role(user($db, 2));
  eq(count(audit_rows($db, "action = 'roles_invalid'")), 1, 'roles_invalid раз в час');
};
$tests['роли: неизвестная роль и чужой регистр — client'] = function () {
  $db = fresh(array('100' => 'superadmin', '200' => 'Manager'));
  eq(studio_role(user($db, 1)), 'client', 'superadmin не роль кабинета');
  eq(studio_role(user($db, 2)), 'client', 'Manager с заглавной — не роль');
};
$tests['роли: роль до первого входа включается при входе'] = function () {
  $db = fresh(array('100' => 'admin', '536' => 'manager'));
  $db->prepare('INSERT INTO users (tg_id, tg_name, created_at) VALUES (?, ?, ?)')->execute(array('536', 'Новая', gmdate('c')));
  $id = (int)$db->lastInsertId();
  eq(studio_role(user($db, $id)), 'manager', 'новый пользователь с ролью из файла');
};
$tests['роли: поле role в теле запроса игнорируется'] = function () {
  $db = fresh();
  list($c) = call($db, 3, 'board', array('role' => 'admin'));
  eq($c, 403, 'клиент с role=admin в теле — 403');
};

// --- Права -----------------------------------------------------------------------------------------------
$tests['права: гость 401, клиент 403 на каждое действие'] = function () {
  $db = fresh();
  foreach (array_keys(studio_actions()) as $a) {
    list($c) = call($db, 0, $a);
    eq($c, 401, "гость $a");
    list($c) = call($db, 3, $a);
    eq($c, 403, "клиент $a");
  }
  ok(count(audit_rows($db, "action = 'denied'")) >= 1, 'отказ клиенту записан в журнал');
};
$tests['права: только admin — корзина, журнал, удаление'] = function () {
  $db = fresh();
  $cl = mk_client($db);
  $d = mk_deal($db, $cl['id']);
  $adminOnly = array(
    'deal_delete' => array('id' => $d['id']), 'deal_restore' => array('id' => $d['id']),
    'client_delete' => array('id' => $cl['id']), 'client_restore' => array('id' => $cl['id']),
    'trash' => array(), 'audit' => array(),
  );
  foreach ($adminOnly as $a => $in) {
    list($c) = call($db, 2, $a, $in);
    eq($c, 403, "менеджер $a");
  }
  list($c) = call($db, 1, 'trash');
  eq($c, 200, 'админ видит корзину');
  list($c) = call($db, 1, 'audit');
  eq($c, 200, 'админ видит журнал');
};
$tests['права: неизвестное действие — 404, не тот метод — 405'] = function () {
  $db = fresh();
  list($c) = call($db, 1, 'set_role', array(), 'POST');
  eq($c, 404, 'set_role не существует');
  list($c) = call($db, 1, 'board', array(), 'POST');
  eq($c, 405, 'board по POST');
  list($c) = call($db, 1, 'client_save', array(), 'GET');
  eq($c, 405, 'client_save по GET');
};
$tests['права: в API нет действий с ролью'] = function () {
  foreach (array_keys(studio_actions()) as $a) ok(stripos($a, 'role') === false, "действие $a не про роли");
};

// --- Запросы (Origin, тип тела) ---------------------------------------------------------------------------
$tests['запросы: Origin и тип тела'] = function () {
  eq(studio_request_guard('POST', '', 'application/json'), array(403, 'Запрещено'), 'POST без Origin');
  eq(studio_request_guard('POST', 'https://evil.example', 'application/json'), array(403, 'Запрещено'), 'чужой Origin');
  eq(studio_request_guard('POST', 'https://www.nikalimp.ru', 'application/json'), array(403, 'Запрещено'), 'www не принимаем');
  eq(studio_request_guard('POST', 'http://nikalimp.ru', 'application/json'), array(403, 'Запрещено'), 'http не принимаем');
  eq(studio_request_guard('POST', 'https://nikalimp.ru', 'text/plain'), array(415, 'Нужен JSON'), 'text/plain — 415');
  eq(studio_request_guard('POST', 'https://nikalimp.ru', 'application/x-www-form-urlencoded'), array(415, 'Нужен JSON'), 'форма — 415');
  eq(studio_request_guard('POST', 'https://nikalimp.ru', 'application/json; charset=utf-8'), null, 'свой POST');
  eq(studio_request_guard('POST', 'http://localhost:3010', 'application/json'), null, 'разработка');
  eq(studio_request_guard('GET', '', ''), null, 'GET без Origin');
  eq(studio_request_guard('GET', 'https://evil.example', ''), array(403, 'Запрещено'), 'GET с чужим Origin');
};
$tests['запросы: не больше 120 в минуту'] = function () {
  $db = fresh();
  $GLOBALS['STUDIO_NOW'] = 1800000000;
  for ($i = 0; $i < 120; $i++) { list($c) = call($db, 2, 'whoami'); }
  eq($c, 200, '120-й запрос проходит');
  list($c) = call($db, 2, 'whoami');
  eq($c, 429, '121-й — 429');
  $GLOBALS['STUDIO_NOW'] = 1800000061;
  list($c) = call($db, 2, 'whoami');
  eq($c, 200, 'через минуту снова можно');
  unset($GLOBALS['STUDIO_NOW']);
};

// --- Сессия ----------------------------------------------------------------------------------------------
$tests['сессия: простой 12 часов и предел 7 дней'] = function () {
  $db = fresh();
  $t = 1800000000;
  $hash = str_repeat('a', 64);
  $loginAt = $t;
  eq(studio_session_ok($db, $hash, $loginAt, $t + 60), true, 'сразу после входа');
  eq(studio_session_ok($db, $hash, $loginAt, $t + 11 * 3600), true, 'через 11 часов работы');
  eq(studio_session_ok($db, $hash, $loginAt, $t + 22 * 3600), true, 'ещё через 11 часов — отсчёт от последнего запроса');
  eq(studio_session_ok($db, $hash, $loginAt, $t + 35 * 3600), false, 'простой 13 часов');
  $h2 = str_repeat('b', 64);
  eq(studio_session_ok($db, $h2, $t, $t + 13 * 3600), false, 'вошёл 13 часов назад, Студию не открывал — старая cookie не начинает отсчёт');
  $h3 = str_repeat('c', 64);
  $ok = true;
  for ($h = 1; $h <= 24 * 7 - 1; $h += 10) $ok = $ok && studio_session_ok($db, $h3, $t, $t + $h * 3600);
  eq($ok, true, 'неделя активной работы');
  eq(studio_session_ok($db, $h3, $t, $t + 7 * 86400 + 60), false, 'предел 7 дней');
  studio_session_end($db, $h3);
  eq((int)$db->query("SELECT COUNT(*) FROM studio_sessions WHERE hash = '$h3'")->fetchColumn(), 0, 'выход удаляет строку');
};

// --- Журнал ----------------------------------------------------------------------------------------------
$tests['журнал: каждое изменение пишет строку с IP и изменёнными полями'] = function () {
  $db = fresh();
  $cl = mk_client($db);
  $rows = audit_rows($db, "entity = 'client'");
  eq(count($rows), 1, 'create клиента');
  eq($rows[0]['action'], 'create', 'действие create');
  eq($rows[0]['ip'], '203.0.113.7', 'IP записан');
  eq($rows[0]['actor_role'], 'manager', 'роль автора');
  list($c) = call($db, 2, 'client_save', array('id' => $cl['id'], 'name' => 'Альфа Плюс', 'telegram' => 'alfa_ru', 'site' => 'alfa.ru', 'source' => 'сайт', 'updated_at' => $cl['updated_at']));
  eq($c, 200, 'изменение клиента');
  $rows = audit_rows($db, "entity = 'client' AND action = 'update'");
  eq(json_decode($rows[0]['before_json'], true), array('name' => 'Альфа'), 'было — только изменённое поле');
  eq(json_decode($rows[0]['after_json'], true), array('name' => 'Альфа Плюс'), 'стало — только изменённое поле');
};
$tests['журнал: изменить и удалить запись нельзя'] = function () {
  $db = fresh();
  mk_client($db);
  $id = (int)$db->query('SELECT MAX(id) FROM studio_audit')->fetchColumn();
  $attempts = array(
    "UPDATE studio_audit SET action = 'x' WHERE id = $id",
    "UPDATE studio_audit SET before_json = NULL, after_json = '{\"redacted\":true}' WHERE id = $id",
    "UPDATE studio_audit SET before_json = '{\"redacted\":true}', after_json = '{\"redacted\":true}', ip = '1.1.1.1' WHERE id = $id",
    "UPDATE studio_audit SET before_json = '{\"redacted\":true}', after_json = '{\"redacted\":true}', at = '2000-01-01T00:00:00Z' WHERE id = $id",
    "DELETE FROM studio_audit WHERE id = $id",
  );
  foreach ($attempts as $sql) {
    $failed = false;
    try { $db->exec($sql); } catch (Exception $e) { $failed = true; }
    ok($failed, 'отклонено: ' . $sql);
  }
  $db->exec("UPDATE studio_audit SET before_json = '{\"redacted\":true}', after_json = '{\"redacted\":true}' WHERE id = $id");
  eq($db->query("SELECT after_json FROM studio_audit WHERE id = $id")->fetchColumn(), '{"redacted":true}', 'обезличивание разрешено');
};

// --- Этапы -----------------------------------------------------------------------------------------------
$tests['этапы: начальные 9, один closed, повторно не создаются'] = function () {
  $db = fresh();
  studio_reset_cache();
  studio_db($db);
  $titles = $db->query('SELECT title FROM studio_stages ORDER BY position')->fetchAll(PDO::FETCH_COLUMN);
  eq($titles, array('Лид', 'Квалификация', 'КП', 'Согласование', 'Оплата', 'Производство', 'Сдача', 'Допродажа', 'Закрыта'), 'этапы по порядку');
  eq((int)$db->query("SELECT COUNT(*) FROM studio_stages WHERE kind = 'closed'")->fetchColumn(), 1, 'один closed');
};
$tests['этапы: создать, переименовать, порядок, архив'] = function () {
  $db = fresh();
  list($c, $r) = call($db, 2, 'stage_save', array('title' => 'Бриф', 'kind' => 'closed'));
  eq($c, 200, 'менеджер добавляет этап');
  eq($r['stage']['kind'], 'open', 'новый этап всегда open');
  $id = $r['stage']['id'];
  list($c) = call($db, 2, 'stage_save', array('id' => $id, 'title' => 'Бриф клиента', 'updated_at' => 'old'));
  eq($c, 409, 'устаревший updated_at — 409');
  list($c, $r) = call($db, 2, 'stage_save', array('id' => $id, 'title' => 'Бриф клиента', 'updated_at' => $r['stage']['updated_at']));
  eq($c, 200, 'переименование');
  list($c) = call($db, 2, 'stage_save', array('title' => str_repeat('я', 41)));
  eq($c, 400, 'название длиннее 40');
  $ids = $db->query('SELECT id FROM studio_stages WHERE archived_at IS NULL ORDER BY position DESC')->fetchAll(PDO::FETCH_COLUMN);
  list($c) = call($db, 2, 'stage_reorder', array('ids' => array_map('intval', $ids)));
  eq($c, 200, 'обратный порядок');
  list($c) = call($db, 2, 'stage_reorder', array('ids' => array(1, 2)));
  eq($c, 400, 'неполный список этапов');
  $closed = stage_id($db, 'Закрыта');
  list($c) = call($db, 2, 'stage_archive', array('id' => $closed));
  eq($c, 409, 'closed нельзя в архив');
  $cl = mk_client($db);
  mk_deal($db, $cl['id'], 'Сайт', 'КП');
  list($c, $r) = call($db, 2, 'stage_archive', array('id' => stage_id($db, 'КП')));
  eq($c, 409, 'этап со сделкой нельзя в архив');
  list($c) = call($db, 2, 'stage_archive', array('id' => stage_id($db, 'Лид')));
  eq($c, 200, 'пустой этап — в архив');
  list($c, $r) = call($db, 2, 'stages');
  eq(count($r['stages']), 10, 'stages отдаёт и архив');
  list($c) = call($db, 2, 'stage_restore', array('id' => stage_id($db, 'Лид')));
  eq($c, 200, 'вернуть из архива');
};
$tests['этапы: последний open нельзя в архив'] = function () {
  $db = fresh();
  $open = $db->query("SELECT id FROM studio_stages WHERE kind = 'open' ORDER BY position")->fetchAll(PDO::FETCH_COLUMN);
  $last = array_pop($open);
  foreach ($open as $id) call($db, 2, 'stage_archive', array('id' => (int)$id));
  list($c) = call($db, 2, 'stage_archive', array('id' => (int)$last));
  eq($c, 409, 'последний open');
};

// --- Сделки ----------------------------------------------------------------------------------------------
$tests['сделки: создать на открытом этапе'] = function () {
  $db = fresh();
  $cl = mk_client($db);
  $d = mk_deal($db, $cl['id']);
  eq($d['stage_id'], stage_id($db, 'Лид'), 'на этапе Лид');
  eq($d['amount'], 50000, 'сумма');
  list($c, $r) = call($db, 2, 'board');
  eq($c, 200, 'доска');
  $deals = array_values(array_filter($r['deals'], function ($x) use ($d) { return $x['id'] === $d['id']; }));
  eq(count($deals), 1, 'сделка на доске');
  eq($deals[0]['client_name'], 'Альфа', 'с именем клиента');
  list($c) = call($db, 2, 'deal_save', array('client_id' => $cl['id'], 'title' => 'X', 'stage_id' => stage_id($db, 'Закрыта')));
  eq($c, 400, 'нельзя создать на closed');
  list($c) = call($db, 2, 'deal_save', array('client_id' => 999, 'title' => 'X'));
  eq($c, 404, 'нет клиента');
  list($c) = call($db, 2, 'deal_save', array('client_id' => $cl['id'], 'title' => 'X', 'amount' => -5));
  eq($c, 400, 'отрицательная сумма');
  list($c) = call($db, 2, 'deal_save', array('client_id' => $cl['id'], 'title' => 'X', 'owner_id' => 3));
  eq($c, 400, 'ответственный не сотрудник');
  list($c, $r) = call($db, 2, 'deal_save', array('client_id' => $cl['id'], 'title' => 'Без этапа', 'owner_id' => 2));
  eq($c, 200, 'без этапа — первый open');
  eq($r['deal']['stage_id'], stage_id($db, 'Лид'), 'первый open — Лид');
};
$tests['сделки: изменение без stage_id и с updated_at'] = function () {
  $db = fresh();
  $cl = mk_client($db);
  $d = mk_deal($db, $cl['id']);
  list($c) = call($db, 2, 'deal_save', array('id' => $d['id'], 'client_id' => $cl['id'], 'title' => 'Сайт 2', 'stage_id' => stage_id($db, 'Закрыта'), 'updated_at' => $d['updated_at']));
  eq($c, 400, 'этап меняется только переносом');
  list($c) = call($db, 2, 'deal_save', array('id' => $d['id'], 'client_id' => $cl['id'], 'title' => 'Сайт 2', 'updated_at' => '2000-01-01T00:00:00Z'));
  eq($c, 409, 'чужая правка — 409');
  list($c, $r) = call($db, 2, 'deal_save', array('id' => $d['id'], 'client_id' => $cl['id'], 'title' => 'Сайт 2', 'amount' => null, 'updated_at' => $d['updated_at']));
  eq($c, 200, 'изменение');
  eq($r['deal']['amount'], null, 'сумму можно очистить');
};
$tests['сделки: закрыть с итогом и вернуть'] = function () {
  $db = fresh();
  $cl = mk_client($db);
  $d = mk_deal($db, $cl['id'], 'Сайт', 'Сдача');
  $closed = stage_id($db, 'Закрыта');
  list($c, $r) = call($db, 2, 'deal_move', array('id' => $d['id'], 'stage_id' => $closed, 'position' => 0, 'updated_at' => $d['updated_at']));
  eq($c, 400, 'без итога — 400');
  eq($r['field'], 'outcome', 'ошибка у поля outcome');
  list($c, $r) = call($db, 2, 'deal_move', array('id' => $d['id'], 'stage_id' => $closed, 'position' => 0, 'outcome' => 'won', 'updated_at' => $d['updated_at']));
  eq($c, 200, 'закрыта с итогом');
  eq($r['deal']['outcome'], 'won', 'итог won');
  ok(!empty($r['deal']['closed_at']), 'closed_at стоит');
  list($c, $r) = call($db, 2, 'deal_move', array('id' => $d['id'], 'stage_id' => stage_id($db, 'Допродажа'), 'position' => 0, 'updated_at' => $r['deal']['updated_at']));
  eq($c, 200, 'вернули в работу');
  eq($r['deal']['outcome'], null, 'итог снят');
  eq($r['deal']['closed_at'], null, 'closed_at снят');
  eq(count(audit_rows($db, "entity = 'deal' AND action = 'move'")), 2, 'два переноса в журнале');
};
$tests['сделки: порядок в колонке и stage_at'] = function () {
  $db = fresh();
  $GLOBALS['STUDIO_NOW'] = 1800000000;
  $cl = mk_client($db);
  $a = mk_deal($db, $cl['id'], 'A');
  $b = mk_deal($db, $cl['id'], 'B');
  $x = mk_deal($db, $cl['id'], 'X', 'КП');
  $GLOBALS['STUDIO_NOW'] = 1800003600;
  list($c, $r) = call($db, 2, 'deal_move', array('id' => $x['id'], 'stage_id' => stage_id($db, 'Лид'), 'position' => 1, 'updated_at' => $x['updated_at']));
  eq($c, 200, 'перенос в середину');
  $order = $db->query('SELECT title FROM studio_deals WHERE stage_id = ' . stage_id($db, 'Лид') . ' ORDER BY position')->fetchAll(PDO::FETCH_COLUMN);
  eq($order, array('A', 'X', 'B'), 'X встала второй');
  eq($r['deal']['stage_at'], gmdate('Y-m-d\TH:i:s\Z', 1800003600), 'stage_at обновлён');
  $GLOBALS['STUDIO_NOW'] = 1800007200;
  list($c, $r) = call($db, 2, 'deal_move', array('id' => $x['id'], 'stage_id' => stage_id($db, 'Лид'), 'position' => 0, 'updated_at' => $r['deal']['updated_at']));
  eq($r['deal']['stage_at'], gmdate('Y-m-d\TH:i:s\Z', 1800003600), 'внутри этапа stage_at не меняется');
  unset($GLOBALS['STUDIO_NOW']);
};
$tests['сделки: на этап в архиве перенести нельзя'] = function () {
  $db = fresh();
  $cl = mk_client($db);
  $d = mk_deal($db, $cl['id']);
  call($db, 2, 'stage_archive', array('id' => stage_id($db, 'КП')));
  list($c) = call($db, 2, 'deal_move', array('id' => $d['id'], 'stage_id' => stage_id($db, 'КП'), 'position' => 0, 'updated_at' => $d['updated_at']));
  eq($c, 400, 'этап в архиве');
};

// --- Корзина ---------------------------------------------------------------------------------------------
$tests['корзина: удаление клиента уносит сделки, менеджер получает 404'] = function () {
  $db = fresh();
  $cl = mk_client($db);
  $d = mk_deal($db, $cl['id']);
  $old = mk_deal($db, $cl['id'], 'Старая');
  call($db, 1, 'deal_delete', array('id' => $old['id']));
  list($c) = call($db, 1, 'client_delete', array('id' => $cl['id']));
  eq($c, 200, 'админ удаляет клиента');
  list($c) = call($db, 2, 'client', array('id' => $cl['id']));
  eq($c, 404, 'менеджер: клиент 404');
  list($c) = call($db, 2, 'deal', array('id' => $d['id']));
  eq($c, 404, 'менеджер: сделка 404');
  list($c) = call($db, 2, 'deal_save', array('client_id' => $cl['id'], 'title' => 'Новая'));
  eq($c, 404, 'нельзя создать сделку на удалённого клиента');
  list($c) = call($db, 1, 'deal_restore', array('id' => $d['id']));
  eq($c, 409, 'сделку удалённого клиента нельзя вернуть');
  list($c, $r) = call($db, 1, 'trash');
  eq(count($r['clients']), 1, 'клиент в корзине');
  eq(count($r['deals']), 2, 'обе сделки в корзине');
  list($c) = call($db, 1, 'client_restore', array('id' => $cl['id']));
  eq($c, 200, 'вернуть клиента');
  eq((int)$db->query('SELECT COUNT(*) FROM studio_deals WHERE deleted_at IS NULL')->fetchColumn(), 1, 'вернулась только сделка, удалённая вместе с клиентом');
};
$tests['корзина: сделка с этапа в архиве возвращается на первый open'] = function () {
  $db = fresh();
  $cl = mk_client($db);
  $d = mk_deal($db, $cl['id'], 'Сайт', 'КП');
  call($db, 1, 'deal_delete', array('id' => $d['id']));
  call($db, 2, 'stage_archive', array('id' => stage_id($db, 'КП')));
  list($c, $r) = call($db, 1, 'deal_restore', array('id' => $d['id']));
  eq($c, 200, 'вернули');
  eq($r['deal']['stage_id'], stage_id($db, 'Лид'), 'на первом open');
};

// --- Клиенты ---------------------------------------------------------------------------------------------
$tests['клиенты: поля, поиск по-русски, страницы'] = function () {
  $db = fresh();
  $cl = mk_client($db, 'Алёна Ёлкина');
  eq($cl['telegram'], 'alfa_ru', 'Telegram без @');
  eq($cl['site'], 'alfa.ru', 'сайт — домен');
  list($c, $r) = call($db, 2, 'clients', array('q' => 'алена'));
  eq($r['total'], 1, '«алена» находит «Алёна»');
  list($c, $r) = call($db, 2, 'clients', array('q' => 'ЕЛКИН'));
  eq($r['total'], 1, '«ЕЛКИН» находит «Ёлкина»');
  list($c, $r) = call($db, 2, 'clients', array('q' => '50%'));
  eq($r['total'], 0, '% не работает как шаблон');
  for ($i = 0; $i < 60; $i++) mk_client($db, "Клиент $i");
  list($c, $r) = call($db, 2, 'clients', array('page' => 2, 'sort' => 'name'));
  eq($r['total'], 61, 'всего 61');
  eq(count($r['clients']), 11, 'вторая страница — 11');
  list($c) = call($db, 2, 'client_save', array('name' => ''));
  eq($c, 400, 'пустое имя');
  list($c) = call($db, 2, 'client_save', array('name' => 'X', 'telegram' => 'bad name!'));
  eq($c, 400, 'плохой Telegram');
  list($c) = call($db, 2, 'client_save', array('name' => 'X', 'notes' => str_repeat('a', 4001)));
  eq($c, 400, 'заметки длиннее 4000');
};
$tests['клиенты: история без IP'] = function () {
  $db = fresh();
  $cl = mk_client($db);
  list($c, $r) = call($db, 2, 'client', array('id' => $cl['id']));
  eq($c, 200, 'карточка');
  eq(count($r['history']), 1, 'одна запись истории');
  ok(!array_key_exists('ip', $r['history'][0]), 'в истории нет IP');
  list($c, $r) = call($db, 1, 'audit');
  ok(array_key_exists('ip', $r['rows'][0]), 'в журнале админа IP есть');
};
$tests['whoami: роль и сотрудники'] = function () {
  $db = fresh();
  list($c, $r) = call($db, 2, 'whoami');
  eq($r['role'], 'manager', 'роль');
  eq(array_map(function ($s) { return $s['id']; }, $r['staff']), array(1, 2), 'сотрудники — Ник и Алёна');
};

$tests['мастер-доступ к отчётам: по роли admin и tg_id, не по username'] = function () {
  $db = fresh();
  $db->exec("UPDATE users SET tg_username = 'nikitaaalimpiev' WHERE id = 3");
  eq(reports_is_master_admin(user($db, 1), array()), true, 'admin из файла ролей');
  eq(reports_is_master_admin(user($db, 2), array()), false, 'manager — нет');
  eq(reports_is_master_admin(user($db, 3), array()), false, 'чужой с username Ника — нет');
  eq(reports_is_master_admin(user($db, 3), array('admin_usernames' => array('nikitaaalimpiev'))), false, 'admin_usernames больше не работает');
  eq(reports_is_master_admin(user($db, 3), array('admin_tg_ids' => array(300))), true, 'admin_tg_ids из config.php');
  eq(reports_is_master_admin(null, array()), false, 'гость');
};

// --- Знания из NikitOS (§10.3) ---------------------------------------------------------------------------
function ext_item($over = array()) {
  return array_replace_recursive(array(
    'key' => 'p-ural', 'name' => 'URALDOMA', 'site' => 'https://uraldoma.ru/', 'kind' => 'site', 'summary' => 'Ремонт квартир',
    'stage' => array('n' => 6, 'title' => 'Сборка', 'since' => '2026-11-16', 'note' => ''),
    'people' => array(array('name' => 'Николай', 'telegram' => '@nikolay_ur')),
    'money' => array('received' => 40000, 'waiting' => 10000), 'tasks' => array('open' => 2, 'overdue' => 0),
    'seo' => array('google' => array('clicks' => 158, 'impressions' => 15435, 'position' => 12.9, 'prevClicks' => 180), 'yandex' => null, 'aiClicks' => 25),
    'geo' => array('date' => '2026-11-28', 'share' => 0), 'factory' => array('published7' => 4, 'ready' => 1, 'failed' => 0, 'next' => null),
    'deal' => array('title' => 'URALDOMA — сайт', 'amount' => 50000),
    'evil' => '<script>',
  ), $over);
}
function ext_sync($db, $items) { return studio_sync_import($db, array('v' => 1, 'clients' => $items)); }
function ext_deal($db) { return $db->query("SELECT * FROM studio_deals WHERE ext_key = 'nikitos:p-ural'")->fetch(); }

$tests['NikitOS: импорт создаёт клиента без сделки'] = function () {
  $db = fresh();
  $n = ext_sync($db, array(ext_item()));
  eq($n['clients_created'], 1, 'клиент создан');
  eq($n['deals_created'], 0, 'сделка не создаётся');
  $c = $db->query("SELECT * FROM studio_clients WHERE ext_key = 'nikitos:p-ural'")->fetch();
  eq($c['site'], 'uraldoma.ru', 'сайт без схемы');
  eq($c['telegram'], 'nikolay_ur', 'Telegram из людей проекта');
  eq($c['source'], 'NikitOS', 'источник');
  $ext = json_decode($c['ext_json'], true);
  eq($ext['money']['received'], 40000, 'деньги в снимке');
  ok(!isset($ext['evil']), 'лишние поля отброшены');
  eq(ext_deal($db),false,'отдельная воронка');
  eq(count(audit_rows($db, "actor_role = 'nikitos'")),1,'журнал клиента');
  eq(call($db,2,'client',['id'=>$c['id']])[0],404,'импорт закрыт до назначения');
  call($db,1,'client_assign',['client_id'=>$c['id'],'manager_id'=>2]);
  list($code, $r) = call($db, 2, 'client', array('id' => (int)$c['id']));
  eq($code, 200, 'менеджер видит карточку');
  eq($r['client']['ext']['stage']['n'], 6, 'карточка отдаёт снимок');
  eq($r['client']['synced'], true, 'метка NikitOS');
  ok(in_array('NikitOS', array_column($r['history'],'actor'),true), 'автор в истории — NikitOS');
};
$tests['NikitOS: повтор без изменений не пишет журнал'] = function () {
  $db = fresh();
  ext_sync($db, array(ext_item()));
  $before = count(audit_rows($db));
  $n = ext_sync($db, array(ext_item(array('seo' => array('aiClicks' => 30)))));
  eq(count(audit_rows($db)), $before, 'журнал не вырос');
  eq($n['clients_created'] + $n['clients_updated'] + $n['deals_created'] + $n['deals_moved'] + $n['deals_updated'], 0, 'изменений нет');
  $c = $db->query("SELECT ext_json FROM studio_clients WHERE ext_key = 'nikitos:p-ural'")->fetchColumn();
  eq(json_decode($c, true)['seo']['aiClicks'], 30, 'снимок обновлён');
};
$tests['NikitOS: сопровождение и архив не меняют ручную продажу'] = function () {
  $db=fresh();
  ext_sync($db,array(ext_item()));
  call($db,1,'client_assign',['client_id'=>(int)$db->query('SELECT id FROM studio_clients')->fetchColumn(),'manager_id'=>2]);
  $d=mk_deal($db,(int)$db->query('SELECT id FROM studio_clients')->fetchColumn());
  foreach (array(10,11) as $stage) ext_sync($db,array(ext_item(array('stage'=>array('n'=>$stage)))));
  $after=studio_row($db,'studio_deals',$d['id']);
  eq($after['outcome'],null,'нет автоматической победы');
  eq((int)$after['stage_id'],(int)$d['stage_id'],'этап не изменён');
};
$tests['Стратегия доступна только администратору'] = function () {
  $db=fresh();
  eq(call($db,3,'strategy')[0],403,'клиент');
  eq(call($db,2,'strategy')[0],403,'менеджер');
  eq(call($db,1,'strategy')[0],503,'нет файла');
  $file=ACC_DIR.'/studio-strategy.json';
  file_put_contents($file,'{"sections":[{}],"phases":[{"ids":[999]}]}');
  eq(call($db,1,'strategy')[1]['phases'][0]['tasks'],array(null),'утраченная задача');
  unlink($file);
};
$tests['Календарь и повестка: доступ, Москва, комментарии и правила'] = function () {
  $db=fresh(); $now=strtotime('2026-12-21 08:30 UTC'); $GLOBALS['STUDIO_NOW']=$now;
  $file=ACC_DIR.'/studio-busy.json';
  try {
    eq(call($db,3,'calendar')[0],403,'клиент не видит календарь');
    eq(call($db,3,'agenda_add')[0],403,'клиент не пишет');
    eq(call($db,2,'agenda_rules')[0],403,'правила только администратору');
    eq(call($db,2,'calendar')[1]['meeting'],'2026-12-21','идёт планёрка');
    $GLOBALS['STUDIO_NOW']=$now+1800;
    eq(call($db,2,'calendar')[1]['meeting'],'2026-12-25','после полудня следующая встреча');
    $GLOBALS['STUDIO_NOW']=$now;
    $in=array('meeting'=>'2026-12-21','body'=>'Проверить договор');
    eq(call($db,2,'agenda_add',array('meeting'=>'2026-12-22')+$in)[0],400,'неверный день');
    eq(call($db,2,'agenda_add',array('body'=>' ')+$in)[0],400,'пустой текст');
    eq(call($db,2,'agenda_add',$in)[0],200,'комментарий');
    eq(call($db,1,'calendar')[1]['notes'][0]['author'],2,'автор');
    eq(call($db,1,'calendar',array('meeting'=>'2026-12-25'))[1]['notes'],array(),'комментарии по датам');
    $client=mk_client($db);
    $task=array('title'=>'Тест','description'=>'Описание','owner_id'=>2,'client_id'=>$client['id'],'due'=>'2026-12-21');
    eq(call($db,1,'task_save',$task)[0],200,'задача');
    eq(call($db,1,'calendar')[1]['tasks'],array(),'автоподбор выключен');
    eq(call($db,1,'agenda_rules',array('statuses'=>array('sent')))[0],400,'отправленные исключены');
    eq(call($db,1,'agenda_rules',array('statuses'=>array('open')))[0],200,'выбор статусов');
    eq(count(call($db,2,'calendar')[1]['tasks']),1,'общие правила');
    file_put_contents($file,json_encode(array('at'=>$now,'from'=>$now-36000,'to'=>$now+86400,'people'=>array(array(array($now,$now+120,'secret')),null))));
    eq(studio_busy($now)['people'],array(array(array($now,$now+120)),null),'только интервалы');
    eq(studio_busy($now+7201),null,'устаревшие интервалы скрыты');
  } finally {unset($GLOBALS['STUDIO_NOW']);@unlink($file);}
};
$tests['Задачи: проверка связей, сроков, владельца, конфликта и закрытия'] = function () {
  $db=fresh(); $c=mk_client($db); $d=mk_deal($db,$c['id']);
  $f=array('title'=>'Проверить','description'=>'Сверить с планом','owner_id'=>2,'client_id'=>$c['id'],'deal_id'=>$d['id'],'due'=>'2027-01-01');
  foreach (array('due'=>'2026-02-30','owner_id'=>3,'client_id'=>mk_client($db,'Бета')['id'],'status'=>'sent') as $k=>$v)
    eq(call($db,2,'task_save',array($k=>$v)+$f)[0],400,'отклонено '.$k);
  eq(call($db,2,'task_save',$f)[0],200,'создание');
  $row=call($db,1,'tasks')[1]['tasks'][0];
  eq($row['owner_id'],2,'исполнитель');
  $row['status']='done';
  eq(call($db,2,'task_save',$row)[0],200,'закрытие');
  eq(call($db,2,'task_save',$row)[0],409,'повтор старой версии');
  eq(count(audit_rows($db,"entity='task'")),2,'история');
};
$tests['Отчёт: только свежий, без дублей, отправка после проверки'] = function () {
  $tz=date_default_timezone_get(); date_default_timezone_set('Europe/Moscow');
  $db=fresh(); $GLOBALS['STUDIO_NOW']=strtotime('2026-12-19 21:00 UTC');
  $dir=ACC_DIR.'/reports/projects'; @mkdir($dir,0700,true);
  $f=$dir.'/uraldoma.ru.json';
  $item=ext_item(array('weekly'=>true));
  $r=array('host'=>'uraldoma.ru','source'=>'weekly','date'=>'2026-12-13','summary'=>array('Итог'));
  file_put_contents($f,json_encode(array($r)));
  ext_sync($db,array($item));
  call($db,1,'client_assign',['client_id'=>(int)$db->query('SELECT id FROM studio_clients')->fetchColumn(),'manager_id'=>2]);
  eq(call($db,2,'tasks')[1]['tasks'],array(),'старый пропущен');
  $r['date']='2026-12-20'; file_put_contents($f,json_encode(array($r)));
  ext_sync($db,array($item)); ext_sync($db,array($item));
  $rows=call($db,2,'tasks')[1]['tasks']; eq(count($rows),1,'ровно один');
  $row=$rows[0]; eq($row['due'],'2026-12-21','срок в понедельник');
  $row['status']='sent'; $row['channel']='Telegram';
  eq(call($db,2,'task_save',$row)[0],409,'сначала проверить');
  $row['status']='reviewed'; eq(call($db,2,'task_save',$row)[0],200,'проверено');
  $row['version']++; $row['status']='sent'; eq(call($db,2,'task_save',$row)[0],200,'отправлено вручную');
  eq(call($db,1,'tasks')[1]['tasks'][0]['sent_by'],2,'отправитель');
  date_default_timezone_set($tz);
  unset($GLOBALS['STUDIO_NOW']); unlink($f);
};
$tests['NikitOS: правки Алёны живут, пока vault не изменит поле'] = function () {
  $db = fresh();
  ext_sync($db, array(ext_item()));
  $c = $db->query("SELECT * FROM studio_clients WHERE ext_key = 'nikitos:p-ural'")->fetch();
  call($db,1,'client_assign',['client_id'=>(int)$db->query('SELECT id FROM studio_clients')->fetchColumn(),'manager_id'=>2]);
  call($db, 2, 'client_save', array('id' => (int)$c['id'], 'name' => 'УралДома', 'site' => 'uraldoma.ru', 'updated_at' => $c['updated_at']));
  ext_sync($db, array(ext_item()));
  eq($db->query("SELECT name FROM studio_clients WHERE id = " . (int)$c['id'])->fetchColumn(), 'УралДома', 'имя Алёны осталось');
  ext_sync($db, array(ext_item(array('name' => 'URALDOMA Group'))));
  eq($db->query("SELECT name FROM studio_clients WHERE id = " . (int)$c['id'])->fetchColumn(), 'URALDOMA Group', 'новое имя из vault');
  ext_sync($db, array(ext_item(array('name' => 'URALDOMA Group', 'deal' => array('amount' => 90000)))));
  eq(ext_deal($db),false,'платёж не создаёт сделку');
};
$tests['NikitOS: корзина и ручной клиент'] = function () {
  $db = fresh();
  $manual = mk_client($db, 'УралДома');
  $db->prepare('UPDATE studio_clients SET site = ? WHERE id = ?')->execute(array('uraldoma.ru', $manual['id']));
  $n = ext_sync($db, array(ext_item()));
  eq($n['clients_linked'], 1, 'ручной клиент с тем же сайтом привязан');
  eq((int)$db->query('SELECT COUNT(*) FROM studio_clients')->fetchColumn(), 1, 'дубля нет');
  list($code) = call($db, 1, 'client_delete', array('id' => $manual['id']));
  eq($code, 200, 'админ удалил');
  $n = ext_sync($db, array(ext_item(array('stage' => array('n' => 8)))));
  eq($n['skipped'], 1, 'клиент в корзине пропущен');
  eq(ext_deal($db),false,'клиент в корзине без сделки');
};
$tests['NikitOS: плохая выгрузка отклонена'] = function () {
  $db = fresh();
  $bad = 0;
  foreach (array(null, array('v' => 2, 'clients' => array()), array('v' => 1)) as $p) {
    try { studio_sync_import($db, $p); } catch (StudioError $e) { $bad++; }
  }
  eq($bad, 3, 'три отказа');
  $n = ext_sync($db, array(array('key' => "x'; DROP", 'name' => 'Y'), array('key' => 'ok', 'name' => '')));
  eq($n['skipped'], 2, 'плохой ключ и пустое имя пропущены');
};
$tests['Миграция сохраняет ручные сделки и позволяет вернуть автоматическую'] = function () {
  $db=fresh(); $c=mk_client($db); $manual=mk_deal($db,$c['id']);
  $db->exec("UPDATE studio_deals SET created_by=0,ext_key='nikitos:edited'");
  $db->exec("INSERT INTO studio_deals(client_id,title,search,stage_id,stage_at,created_by,created_at,updated_at,ext_key)
    SELECT client_id,title,search,stage_id,stage_at,0,created_at,updated_at,'nikitos:auto' FROM studio_deals");
  $auto=(int)$db->lastInsertId();
  $db->exec("UPDATE studio_meta SET v='2' WHERE k='schema'");
  studio_reset_cache(); studio_db($db);
  eq(studio_row($db,'studio_deals',$manual['id'])['deleted_at'],null,'ручные изменения защищены');
  ok(studio_row($db,'studio_deals',$auto,true)['deleted_at']!==null,'автоматическая в корзине');
  eq(call($db,1,'deal_restore',array('id'=>$auto))[0],200,'можно восстановить');
};
$tests['схема: база версии 1 получает столбцы ext_*'] = function () {
  $db = fresh();
  $db->exec("UPDATE studio_meta SET v = '1' WHERE k = 'schema'");
  studio_reset_cache();
  studio_db($db);
  $cols = array_column($db->query('PRAGMA table_info(studio_clients)')->fetchAll(), 'name');
  ok(in_array('ext_json', $cols, true), 'ext_json есть');
  eq($db->query("SELECT v FROM studio_meta WHERE k = 'schema'")->fetchColumn(), '8', 'схема 8');
};
$tests['Сигналы: импорт, разбор, свайп-статусы и перевод в сделку'] = function () {
  $db = fresh();
  $res = studio_signals_import($db, array(
    'v' => 1,
    'signals' => array(
      array(
        'id' => 'tg-1', 'kind' => 'telegram', 'ts' => '2026-12-20T10:00:00Z',
        'source' => 'Telegram', 'chat' => 'Digital Чат', 'author' => '@ivan_dev',
        'contact' => 'ivan_dev', 'link' => 'https://t.me/digitalchat/101',
        'groups' => array('Сайты'), 'text' => 'Нужен корпоративный сайт на Next.js', 'status' => 'new',
      ),
      array(
        'id' => 'w-abc123', 'kind' => 'web', 'ts' => '2026-12-20T11:00:00Z',
        'source' => 'Хабр Q&A', 'chat' => 'Хабр Q&A', 'author' => 'Хабр Q&A',
        'contact' => null, 'link' => 'https://qna.habr.com/q/123',
        'groups' => array('SEO'), 'text' => 'Упал трафик после переезда, ищу SEO аудит', 'status' => 'new',
      ),
    ),
  ));
  eq($res['imported'], 2, 'импортировано 2');
  eq($res['skipped'], 0, 'пропущено 0');
  eq($res['total_new'], 2, 'новых 2');

  // Повторный импорт не дублирует и не сбивает статусы
  eq(call($db, 3, 'signals')[0], 403, 'клиенту сигналы недоступны');
  list($code, $list) = call($db, 2, 'signals');
  eq($code, 200, 'менеджер видит сигналы');
  eq(count($list['signals']), 2, 'в списке 2 сигнала');
  $firstId = $list['signals'][0]['id'];
  $tgSig = $list['signals'][0]['kind'] === 'telegram' ? $list['signals'][0] : $list['signals'][1];

  list($c2, $u2) = call($db, 2, 'signal_status', array('id' => $firstId, 'status' => 'rejected'));
  eq($c2, 200, 'скрыли сигнал');
  eq($u2['signal']['status'], 'rejected', 'статус rejected');

  $res2 = studio_signals_import($db, array(
    'v' => 1,
    'signals' => array(
      array('id' => 'w-abc123', 'kind' => 'web', 'ts' => '2026-12-20T11:00:00Z', 'source' => 'Хабр Q&A', 'chat' => 'Хабр Q&A', 'author' => 'Хабр Q&A', 'link' => 'https://qna.habr.com/q/123', 'groups' => array('SEO'), 'text' => 'Изменённый текст', 'status' => 'new'),
    ),
  ));
  eq($res2['skipped'], 1, 'повторный импорт пропущен');

  // Перевод Telegram-сигнала в сделку
  list($c3, $d3) = call($db, 2, 'signal_to_deal', array('id' => $tgSig['id']));
  eq($c3, 200, 'сделка создана из сигнала');
  eq($d3['client']['telegram'], 'ivan_dev', 'telegram клиента заполнен');
  eq($d3['signal']['status'], 'accepted', 'сигнал стал accepted');
  eq($d3['signal']['deal_id'], $d3['deal']['id'], 'deal_id записан');

  // Повторный перевод возвращает ту же сделку без дубля
  list($c4, $d4) = call($db, 2, 'signal_to_deal', array('id' => $tgSig['id']));
  eq($c4, 200, 'повторный перевод ок');
  eq($d4['deal']['id'], $d3['deal']['id'], 'дубля сделки нет');
};
$tests['Заявки и записи на консультацию: список, статус и перевод в сделку'] = function () {
  $db = fresh();
  @mkdir(LEADS_DIR, 0700, true);
  $row1 = array('time' => '2026-12-20T10:00:00+03:00', 'name' => 'Мария', 'contact' => '@maria_biz', 'site' => 'https://maria.ru/', 'task' => 'Нужен лендинг', 'offer' => 'ai-site', 'page' => '/services/', 'ip' => '198.51.100.1');
  file_put_contents(LEADS_DIR . '/leads.jsonl', json_encode($row1, JSON_UNESCAPED_UNICODE) . "\n");
  $db->exec('CREATE TABLE IF NOT EXISTS bookings (id INTEGER PRIMARY KEY AUTOINCREMENT, date TEXT NOT NULL, slot TEXT NOT NULL, name TEXT NOT NULL, contact TEXT NOT NULL, email TEXT, topic TEXT, meet_url TEXT, ip TEXT, created_at TEXT NOT NULL)');
  $db->prepare("INSERT INTO bookings (date, slot, name, contact, email, topic, meet_url, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    ->execute(array('2026-12-22', '14:00', 'Олег', '@oleg_cto', 'oleg@example.ru', 'Перенос с Тильды', 'https://meet.google.com/abc', '2026-12-20T11:00:00Z'));

  eq(call($db, 3, 'leads')[0], 403, 'клиенту заявки недоступны');
  list($c, $res) = call($db, 2, 'leads');
  eq($c, 200, 'менеджер видит заявки');
  eq(count($res['leads']), 1, 'одна заявка из файла');
  ok(!isset($res['leads'][0]['ip']), 'IP не отдаётся');
  eq(count($res['bookings']), 1, 'одна запись на консультацию');

  $extId = $res['leads'][0]['ext_id'];
  list($cs, $rs) = call($db, 2, 'lead_status', array('ext_id' => $extId, 'status' => 'rejected'));
  eq($cs, 200, 'статус заявки обновлён');
  eq($rs['state']['status'], 'rejected', 'статус rejected');

  list($cd, $rd) = call($db, 2, 'lead_to_deal', array('ext_id' => $extId));
  eq($cd, 200, 'сделка создана из заявки');
  eq($rd['client']['telegram'], 'maria_biz', 'telegram клиента');
  eq($rd['client']['site'], 'maria.ru', 'сайт клиента');
  eq($rd['state']['status'], 'accepted', 'статус стал accepted');

  // Повторный перевод — без дубля
  list($cd2, $rd2) = call($db, 2, 'lead_to_deal', array('ext_id' => $extId));
  eq($cd2, 200, 'повтор ок');
  eq($rd2['deal']['id'], $rd['deal']['id'], 'дубля сделки нет');

  // Перевод записи на консультацию в сделку
  $bExt = $res['bookings'][0]['ext_id'];
  list($cb, $rb) = call($db, 2, 'lead_to_deal', array('ext_id' => $bExt));
  eq($cb, 200, 'сделка из записи создана');
  eq($rb['client']['telegram'], 'oleg_cto', 'telegram из записи');
  @unlink(LEADS_DIR . '/leads.jsonl');
};

// --- Записи звонков (схема 7) ---------------------------------------------------------------------------
$tests['звонки: список, создание, задачи, связь с календарём и импорт'] = function () {
  $db = fresh();
  // Гость и клиент не имеют доступа
  eq(call($db, 3, 'calls')[0], 403, 'клиенту записи недоступны');
  eq(call($db, 2, 'calls')[0], 200, 'менеджер видит записи');

  // Создание записи вручную (например, сегодняшняя планёрка)
  list($cs, $rs) = call($db, 2, 'call_save', array(
    'title' => 'Планёрка 21 декабря',
    'call_date' => '2026-12-21',
    'duration_sec' => 2700,
    'source' => 'tldv',
    'recording_url' => 'https://tldv.io/app/meetings/test-123',
    'participants' => 'Ник, Алёна',
    'summary' => 'Обсудили записи звонков и кнопку треда.',
    'transcript' => 'Ник: сделаем запись звонков. Алёна: хорошо.',
  ));
  eq($cs, 200, 'запись создана');
  $callId = (int)$rs['id'];
  ok($callId > 0, 'id записи > 0');

  // Проверка валидации URL
  eq(call($db, 2, 'call_save', array('title' => 'Тест', 'call_date' => '2026-12-21', 'recording_url' => 'javascript:alert(1)'))[0], 400, 'неверный URL отклонён');

  // Связь с календарём: запись видна в планёрке 2026-12-21
  list($cc, $rc) = call($db, 2, 'calendar', array('meeting' => '2026-12-21'));
  eq($cc, 200, 'календарь ответил');
  eq(count($rc['calls']), 1, 'в календаре 1 запись за дату планёрки');
  eq($rc['calls'][0]['id'], $callId, 'id записи совпадает');

  // Добавление задачи со звонка (без клиента -> создаётся внутренний клиент Студия NikAlimp)
  list($ct, $rt) = call($db, 2, 'call_task_add', array(
    'call_id' => $callId,
    'title' => 'Проверить транскрипт',
    'owner_id' => 1,
    'due' => '2026-12-22',
  ));
  eq($ct, 200, 'задача со звонка создана');
  ok((int)$rt['id'] > 0, 'id задачи > 0');

  // Карточка звонка отдаёт транскрипт и задачи
  list($cd, $rd) = call($db, 2, 'call', array('id' => $callId));
  eq($cd, 200, 'карточка звонка открыта');
  eq(count($rd['tasks']), 1, '1 привязанная задача');
  ok(strpos($rd['call']['transcript'], 'сделаем запись звонков') !== false, 'транскрипт возвращён');

  // Удалять запись может только админ
  eq(call($db, 2, 'call_delete', array('id' => $callId))[0], 403, 'менеджер не удаляет запись');

  // Импорт из NikitOS: идемпотентный + admin_tasks содержит только задачи админа (Ника)
  $imp = studio_calls_import($db, array(
    'v' => 1,
    'calls' => array(
      array(
        'ext_id' => 'rec-demo-1',
        'title' => 'Пятничная планёрка',
        'call_date' => '2026-12-25',
        'duration_sec' => 1800,
        'source' => 'local',
        'recording_url' => 'https://drive.google.com/file/d/demo/view',
        'participants' => 'Ник, Алёна',
        'summary' => 'Подвели итоги недели.',
        'transcript' => 'Ник: настроим синк. Алёна: напишу клиенту.',
        'tasks' => array(
          array('title' => 'Настроить синк', 'owner_role' => 'admin', 'due' => '2026-12-26'),
          array('title' => 'Написать клиенту', 'owner_role' => 'manager', 'due' => '2026-12-26'),
        ),
      ),
    ),
  ));
  eq($imp['imported'], 1, 'импортирована 1 запись');
  eq($imp['tasks_created'], 2, 'создано 2 задачи');
  // В admin_tasks только задачи Ника (id=1), без задачи Алёны (id=2)
  $adminTitles = array_map(function ($x) { return $x['title']; }, $imp['admin_tasks']);
  ok(in_array('Настроить синк', $adminTitles, true), 'задача Ника попала в admin_tasks');
  ok(!in_array('Написать клиенту', $adminTitles, true), 'задача Алёны НЕ попала в admin_tasks');

  // Повторный импорт не создаёт дублей
  $imp2 = studio_calls_import($db, array(
    'v' => 1,
    'calls' => array(
      array(
        'ext_id' => 'rec-demo-1',
        'title' => 'Пятничная планёрка',
        'call_date' => '2026-12-25',
        'tasks' => array(
          array('title' => 'Настроить синк', 'owner_role' => 'admin', 'due' => '2026-12-26'),
        ),
      ),
    ),
  ));
  eq($imp2['imported'], 0, 'повтор не создаёт новую запись');
  eq($imp2['tasks_created'], 0, 'повтор не создаёт дубль задачи');

  // Админ может удалить запись
  eq(call($db, 1, 'call_delete', array('id' => $callId))[0], 200, 'админ удалил запись');
  eq(call($db, 2, 'call', array('id' => $callId))[0], 404, 'удалённая запись не открывается');
};

// --- Статусы задач и канбан (схема 8) -------------------------------------------------------------------
$tests['статусы задач: создание, переименование, порядок, архив и перенос задачи'] = function () {
  $db = fresh();
  list($c, $r) = call($db, 2, 'task_statuses');
  eq($c, 200, 'менеджер видит статусы задач');
  eq(count($r['statuses']), 4, '4 базовых статуса');

  // Создать кастомный статус
  list($cs, $rs) = call($db, 2, 'task_status_save', array('title' => 'На проверке'));
  eq($cs, 200, 'статус создан');
  eq(count($rs['statuses']), 5, 'стало 5 статусов');
  $customId = (int)$rs['id'];
  $customCode = '';
  foreach ($rs['statuses'] as $s) if ($s['id'] === $customId) $customCode = $s['code'];
  ok($customCode !== '', 'код нового статуса задан');

  // Переименовать
  list($cr, $rr) = call($db, 2, 'task_status_save', array('id' => $customId, 'title' => 'Ревью'));
  eq($cr, 200, 'статус переименован');

  // Создать задачу и перенести в новый статус через task_move
  $cid = mk_client($db)['id'];
  list($ct, $rt) = call($db, 2, 'task_save', array(
    'client_id' => $cid, 'owner_id' => 1, 'title' => 'Проверить канбан', 'description' => 'Тест', 'due' => '2026-12-25', 'status' => 'open',
  ));
  eq($ct, 200, 'задача создана');
  $tid = (int)$rt['id'];

  list($cm, $rm) = call($db, 2, 'task_move', array('id' => $tid, 'status' => $customCode, 'version' => 1));
  eq($cm, 200, 'задача перенесена в новый статус');
  eq($rm['status'], $customCode, 'статус обновился');
  eq($rm['version'], 2, 'версия увеличилась');

  // Нельзя архивировать статус с задачами
  eq(call($db, 2, 'task_status_archive', array('id' => $customId))[0], 409, 'статус с задачами нельзя в архив');

  // Переносим задачу обратно и архивируем статус
  eq(call($db, 2, 'task_move', array('id' => $tid, 'status' => 'done', 'version' => 2))[0], 200, 'задача перенесена в done');
  eq(call($db, 2, 'task_status_archive', array('id' => $customId))[0], 200, 'пустой статус ушёл в архив');
  eq(call($db, 2, 'task_status_restore', array('id' => $customId))[0], 200, 'статус вернули из архива');

  // Перестановка порядка
  list($c2, $r2) = call($db, 2, 'task_statuses');
  $ids = array_values(array_map(function ($s) { return $s['id']; }, $r2['statuses']));
  $rev = array_reverse($ids);
  eq(call($db, 2, 'task_status_reorder', array('ids' => $rev))[0], 200, 'порядок статусов обновлён');
};

// --- Статические проверки --------------------------------------------------------------------------------
$tests['код: никто не пишет roles.json и не правит журнал'] = function () {
  foreach (glob(__DIR__ . '/../public/api/*.php') as $f) {
    $src = file_get_contents($f);
    $name = basename($f);
    if (strpos($src, 'roles.json') !== false) {
      ok(!preg_match('/(file_put_contents|rename|copy|unlink|touch)\s*\([^;]*roles/i', $src), "$name: нет записи в roles.json");
      ok(!preg_match('/fopen\s*\([^;]*roles[^;]*[\'"][waxc]/i', $src), "$name: нет fopen на запись roles.json");
    }
    ok(!preg_match('/UPDATE\s+studio_audit|DELETE\s+FROM\s+studio_audit/i', $src), "$name: журнал не правится");
  }
};
$tests['код: SQL совместим с SQLite 3.26'] = function () {
  foreach (array('admin-lib.php', 'admin.php', 'studio-work.php', 'studio-signals.php', 'studio-leads.php', 'studio-calendar.php', 'studio-calls.php') as $n) {
    $src = file_get_contents(__DIR__ . '/../public/api/' . $n);
    ok(!preg_match('/\bRETURNING\b|DROP\s+COLUMN|->>|\)\s*STRICT\b/i', $src), "$n: нет RETURNING, DROP COLUMN, ->>, STRICT");
  }
};

foreach ($tests as $name => $fn) {
  $before = count($GLOBALS['T_FAIL']);
  try { $fn(); } catch (Throwable $e) { $GLOBALS['T_FAIL'][] = "$name: " . $e->getMessage(); fwrite(STDERR, "  ✗ исключение: " . $e->getMessage() . ' ' . $e->getFile() . ':' . $e->getLine() . "\n"); }
  echo (count($GLOBALS['T_FAIL']) === $before ? '✓ ' : '✗ ') . $name . "\n";
}
exec('rm -rf ' . escapeshellarg($tmpRoot));
echo "\nПроверок: " . $GLOBALS['T_PASS'] . ', ошибок: ' . count($GLOBALS['T_FAIL']) . "\n";
exit(count($GLOBALS['T_FAIL']) ? 1 : 0);
