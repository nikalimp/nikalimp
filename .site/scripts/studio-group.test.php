<?php
// Тесты уведомлений Студии и очереди сообщений рабочей Telegram-группы.
error_reporting(E_ALL);
$tmp = sys_get_temp_dir() . '/nikalimp-group-test-' . bin2hex(random_bytes(4));
mkdir($tmp . '/account', 0700, true);
mkdir($tmp . '/leads', 0700, true);
define('ACC_DIR', $tmp . '/account');
define('LEADS_DIR', $tmp . '/leads');

file_put_contents(ACC_DIR . '/roles.json', json_encode(array(
  'v' => 1,
  'roles' => array(
    '1001' => 'admin',
    '1002' => 'manager',
  ),
)));

require __DIR__ . '/../public/api/account-lib.php';
require __DIR__ . '/../public/api/admin-lib.php';
require __DIR__ . '/../public/api/studio-group.php';

$sent = array();
$GLOBALS['STUDIO_NOTIFY_HOOK'] = function ($payload) use (&$sent) {
  $sent[] = $payload;
  return array('ok' => true, 'message_id' => 9000 + count($sent));
};

function ok($cond, $msg) {
  if (!$cond) {
    fwrite(STDERR, "FAIL: $msg\n");
    exit(1);
  }
}

$db = acc_db();
studio_db($db);
$now = date('c');
$db->prepare('INSERT INTO users (tg_id, tg_username, tg_name, name, created_at, seen_at) VALUES (?, ?, ?, ?, ?, ?)')
  ->execute(array('1001', 'nik', 'Ник', 'Ник', $now, $now));
$db->prepare('INSERT INTO users (tg_id, tg_username, tg_name, name, created_at, seen_at) VALUES (?, ?, ?, ?, ?, ?)')
  ->execute(array('1002', 'alena', 'Алёна', 'Алёна', $now, $now));

// 1. Входящее сообщение из чужой группы отклоняется
$rBad = studio_group_ingest($db, array('chat_id' => '-999', 'message_id' => 1, 'text' => 'Привет'));
ok(!$rBad['ok'] && $rBad['status'] === 403, 'Чужая группа должна отклоняться');

$blocked=studio_group_ingest($db,['chat_id'=>'-1005848618342','message_id'=>102,'from_tg_id'=>'888','text'=>'Проверка']);
ok($blocked['status']===403,'Участник без роли не управляет Студией');
// 2. Входящее сообщение из разрешённой группы сохраняется идемпотентно
$r1 = studio_group_ingest($db, array(
  'chat_id' => '-1005848618342',
  'message_id' => 101,
  'from_tg_id' => '1002',
  'from_username' => 'alena',
  'from_name' => 'Алёна',
  'text' => 'Бот, поставь мне задачу подготовить КП для Ромашки до 2026-12-25',
));
ok($r1['ok'] && $r1['saved'] === true, 'Первое сохранение должно вернуть saved=true');
$rDup = studio_group_ingest($db, array(
  'chat_id' => '-1005848618342',
  'message_id' => 101,
  'from_tg_id' => '1002',
  'text' => 'дубль',
));
ok($rDup['ok'] && $rDup['saved'] === false, 'Дубль message_id не должен сохраняться повторно');

// 3. Pull возвращает pending, history и контекст Студии
$pulled = studio_group_pull($db);
ok(count($pulled['pending']) === 1, 'Должно быть 1 необработанное сообщение');
ok(count($pulled['history']) === 1, 'История должна содержать 1 сообщение');
ok(!empty($pulled['studio']['next_meeting']), 'Должна вычисляться ближайшая планёрка');

// 4. Apply создаёт задачу, добавляет повестку, помечает сообщение и шлёт ответ
$applied = studio_group_apply($db, array(
  'processed_ids' => array((int)$pulled['pending'][0]['id']),
  'reply_to_message_id' => 101,
  'reply' => 'Готово! Поставил задачу на Алёну и добавил пункт в повестку.',
  'actions' => array(
    array('type' => 'create_task', 'title' => 'Подготовить КП для Ромашки', 'owner_role' => 'manager', 'due' => '2026-12-25'),
    array('type' => 'create_task', 'title' => 'Согласовать смету', 'owner_role' => 'admin', 'due' => '2026-12-24'),
    array('type' => 'add_agenda', 'body' => 'Обсудить КП для Ромашки'),
  ),
));
ok($applied['ok'] === true, 'apply должен вернуть ok=true');
ok(count($applied['applied']) === 3, 'Должны примениться 3 действия');
ok(count($applied['admin_tasks_created']) === 1, 'Должна вернуться 1 задача админа');
ok(count($sent) === 1 && $sent[0]['reply_to_message_id'] === 101, 'Ответ должен уйти в Telegram с reply_to_message_id');

// 5. Повторный pull пустой
$pulled2 = studio_group_pull($db);
ok(count($pulled2['pending']) === 0, 'После обработки pending должен быть пуст');

// 6. Импорт звонка с саммари и задачами отправляет уведомление в группу
$imp = studio_calls_import($db, array(
  'v' => 1,
  'calls' => array(
    array(
      'internal' => true,
      'ext_id' => 'test-call-1',
      'title' => 'Планёрка понедельник',
      'call_date' => '2026-12-21',
      'participants' => 'Ник, Алёна',
      'summary' => '- Обсудили 3 проекта\n- Решили запустить рассылку',
      'tasks' => array(
        array('title' => 'Обновить лендинг', 'owner_role' => 'admin', 'due' => '2026-12-23'),
        array('title' => 'Написать клиенту', 'owner_role' => 'manager', 'due' => '2026-12-22'),
      ),
    ),
  ),
));
ok($imp['imported'] === 1 && $imp['tasks_created'] === 2, 'Звонок и 2 задачи должны импортироваться');
ok(count($sent) === 2, 'После импорта нового звонка должно уйти уведомление');
ok(strpos($sent[1]['text'], 'Итоги встречи: Планёрка понедельник') !== false, 'Уведомление должно содержать заголовок встречи');
ok(strpos($sent[1]['text'], 'Обновить лендинг') !== false && strpos($sent[1]['text'], 'Написать клиенту') !== false, 'Уведомление должно содержать задачи');

// 7. Повторный импорт того же звонка не дублирует уведомление
$imp2 = studio_calls_import($db, array(
  'v' => 1,
  'calls' => array(
    array(
      'internal' => true,
      'ext_id' => 'test-call-1',
      'title' => 'Планёрка понедельник',
      'call_date' => '2026-12-21',
      'summary' => '- Обсудили 3 проекта',
    ),
  ),
));
ok($imp2['imported'] === 0 && count($sent) === 2, 'Повторный импорт звонка не должен слать повторное уведомление');

studio_calls_import($db,['v'=>1,'calls'=>[['ext_id'=>'private','title'=>'Закрытая запись','call_date'=>'2026-12-21','summary'=>'Только для администратора']]]);
ok(count($sent)===2,'Не отправлять неразмеченный звонок в группу');
// 8. Уведомления по заявке, брифу, записи, заказу, регистрации
studio_notify_lead(array('offer' => 'site', 'name' => 'Иван', 'contact' => '@ivan', 'site' => 'example.ru', 'task' => 'Нужен сайт', 'page' => '/'));
studio_notify_brief(array('type' => 'Лендинг под продукт', 'sphere' => 'B2B', 'name' => 'Анна', 'telegram' => 'anna'));
studio_notify_booking(array('date' => '2026-12-22', 'slot' => '14:00', 'name' => 'Олег', 'telegram' => '@oleg', 'email' => 'o@e.ru', 'invite' => true));
studio_notify_order(array('id' => 1, 'name' => 'Ник', 'tg_username' => 'nik'), 'abcd1234', array('site.ru — Добавить: Блог'));
studio_notify_signup(array('id' => 2, 'tg_name' => 'Мария', 'tg_username' => 'maria'), 'Telegram');
ok(count($sent) === 7, 'Все 5 типов уведомлений должны отправляться');

// 9. Бухгалтерия: импорт, итоги и доступ только для admin
$finImp = studio_finance_import($db, array(
  'v' => 1,
  'rates' => array('$' => 83.5),
  'entries' => array(
    array('date' => '2026-12-11', 'amount' => 60000, 'currency' => '₽', 'rub' => 60000, 'kind' => 'income', 'counterparty' => 'Lebedeva Collection', 'note' => 'Разработка', 'status' => 'получено'),
    array('date' => '2026-12-09', 'amount' => 23.6, 'currency' => '$', 'rub' => 1970.6, 'kind' => 'expense', 'counterparty' => 'Claude Pro', 'note' => 'Anthropic', 'status' => 'оплачено'),
  ),
  'subs' => array(
    array('name' => 'Claude Pro', 'amount' => 23.6, 'currency' => '$', 'monthlyRub' => 1970.6, 'period' => 'месяц', 'next' => '2027-01-10', 'note' => 'Anthropic', 'income' => false),
  ),
));
ok($finImp['entries'] === 2 && $finImp['subs'] === 1, 'Бухгалтерия должна импортировать 2 оплаты и 1 подписку');
$uAdmin = $db->query("SELECT * FROM users WHERE tg_id = '1001'")->fetch(PDO::FETCH_ASSOC);
$uMgr = $db->query("SELECT * FROM users WHERE tg_id = '1002'")->fetch(PDO::FETCH_ASSOC);
list($cMgr, ) = studio_handle($db, $uMgr, 'GET', 'finance', array(), '127.0.0.1');
ok($cMgr === 403, 'Менеджер должен получать 403 на finance');
list($cAdm, $dAdm) = studio_handle($db, $uAdmin, 'GET', 'finance', array(), '127.0.0.1');
ok($cAdm === 200 && count($dAdm['entries']) === 2 && $dAdm['totals']['income_received'] === 60000.0, 'Админ должен получать бухгалтерию и итоги');

ok($dAdm['entries'][0]['note'] === '' && $dAdm['subs'][0]['note'] === '', 'Не сохраняем личные заметки');
ok(studio_handle($db, null, 'GET', 'finance', [], '127.0.0.1')[0] === 401, 'Нет доступа без входа');
$outside = array_merge($uMgr, ['tg_id'=>'9999']);
ok(studio_handle($db, $outside, 'GET', 'finance', [], '127.0.0.1')[0] === 403, 'Нет доступа у клиента');
$GLOBALS['STUDIO_ROLES']['1002'] = 'admin';
ok(studio_handle($db, $uMgr, 'GET', 'finance', [], '127.0.0.1')[0] === 200, 'Доступ второго администратора');
try {
  studio_finance_import($db, ['v'=>1,'entries'=>[[]],'subs'=>[]]);
  ok(false, 'Неполный платёж должен отклоняться');
} catch (InvalidArgumentException $e) {}
ok(count(studio_do_finance(['db'=>$db])['entries']) === 2, 'Старый снимок сохранился');

// Очистка
@unlink(ACC_DIR . '/account.sqlite');
@unlink(ACC_DIR . '/account.sqlite-wal');
@unlink(ACC_DIR . '/account.sqlite-shm');
@unlink(ACC_DIR . '/roles.json');
@rmdir(ACC_DIR);
@rmdir(LEADS_DIR);
@rmdir($tmp);
echo "studio-group.test.php: OK (7 notifications tested)\n";
