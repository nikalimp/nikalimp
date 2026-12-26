<?php
// Бриф на новый сайт (11.12.2026). Форма на /brief/ и в кабинете → account.php?a=brief.
// Гость: бриф сразу уходит в заявки (leads.jsonl) и в карточку клиента, а кабинет ждёт активации.
// Активация: человек открывает бота по ссылке t.me/<бот>?start=brief_<token>, воркер зовёт brief_activate с секретом.
// Сервер заводит пользователя по Telegram ID, переносит карточку и отдаёт боту одноразовую ссылку входа (15 минут).
// Ссылка приходит только в личный чат владельца Telegram, поэтому чужой браузер сессию не получит.

function brief_db($db) {
  $db->exec('CREATE TABLE IF NOT EXISTS briefs (
    token TEXT PRIMARY KEY, client_id INTEGER NOT NULL, data TEXT NOT NULL, tg_username TEXT, created_at INTEGER NOT NULL,
    user_id INTEGER, activated_at INTEGER, magic_hash TEXT, magic_expires INTEGER)');
}

/** Поля брифа из запроса: обрезка, белые списки, обязательные поля. Возвращает [данные, ошибка]. */
function brief_clean($in) {
  $types = array('Личный сайт', 'Корпоративный сайт / услуги', 'Лендинг под продукт', 'Интернет-магазин / каталог', 'Веб-сервис / личный кабинет');
  $terms = array('Как можно скорее', '1–2 месяца', 'Не срочно');
  $budgets = array('до 150 000 ₽', '150 000 – 350 000 ₽', 'от 350 000 ₽', 'Пока не знаю');
  // Типограф может заменить пробелы и дефисы в подписях на неразрывные — сравниваем без них
  $norm = function ($v) { return trim(preg_replace('/[\x{00A0}\x{202F}\x{2009}\s]+/u', ' ', preg_replace('/[\x{2060}\x{200B}\x{00AD}]/u', '', (string)$v))); };
  $d = array(
    'type' => $norm(acc_clean(acc_v($in['type'], ''), 100)),
    'sphere' => acc_clean(acc_v($in['sphere'], ''), 200),
    'features' => array_slice(array_values(array_filter(array_map(function ($f) { return acc_clean($f, 80); }, (array)acc_v($in['features'], array())))), 0, 10),
    'other' => acc_clean(acc_v($in['other'], ''), 500),
    'term' => $norm(acc_clean(acc_v($in['term'], ''), 40)),
    'budget' => $norm(acc_clean(acc_v($in['budget'], ''), 40)),
    'current' => acc_clean(acc_v($in['current'], ''), 200),
    'examples' => acc_clean(acc_v($in['examples'], ''), 500),
    'name' => acc_clean(acc_v($in['name'], ''), 80),
    'telegram' => ltrim(acc_clean(acc_v($in['telegram'], ''), 40), '@'),
    'email' => acc_clean(acc_v($in['email'], ''), 120),
  );
  if (!in_array($d['type'], $types, true)) return array(null, 'Выберите тип сайта');
  if ($d['sphere'] === '') return array(null, 'Укажите сферу бизнеса');
  if ($d['term'] !== '' && !in_array($d['term'], $terms, true)) $d['term'] = '';
  if ($d['budget'] !== '' && !in_array($d['budget'], $budgets, true)) $d['budget'] = '';
  if ($d['email'] !== '' && !filter_var($d['email'], FILTER_VALIDATE_EMAIL)) return array(null, 'Проверьте почту');
  return array($d, null);
}

function brief_task($d) {
  return 'Бриф на сайт. Тип: ' . $d['type'] . '. Сфера: ' . $d['sphere']
    . ($d['features'] ? '. Нужно: ' . implode(', ', $d['features']) : '')
    . ($d['other'] !== '' ? '. Ещё: ' . $d['other'] : '')
    . ($d['term'] !== '' ? '. Сроки: ' . $d['term'] : '')
    . ($d['budget'] !== '' ? '. Бюджет: ' . $d['budget'] : '')
    . ($d['current'] !== '' ? '. Текущий сайт: ' . $d['current'] : '')
    . ($d['examples'] !== '' ? '. Нравятся: ' . $d['examples'] : '')
    . ($d['email'] !== '' ? '. Почта: ' . $d['email'] : '');
}

/** Заявка гостя в общий журнал (вкладка «Заявки» NikitOS и Telegram CRM). */
function brief_lead($d, $source) {
  $lead = $source + array(
    'time' => date('c'), 'name' => $d['name'] !== '' ? $d['name'] : 'Без имени', 'contact' => '@' . $d['telegram'],
    'site' => $d['current'], 'task' => acc_clean(brief_task($d), 4000), 'offer' => 'brief-site', 'page' => '/brief/',
  );
  @mkdir(LEADS_DIR, 0700, true);
  @file_put_contents(LEADS_DIR . '/leads.jsonl', json_encode($lead, JSON_UNESCAPED_UNICODE) . "\n", FILE_APPEND | LOCK_EX);
}

/** Онбординг кабинета из брифа: человек больше не увидит анкету «Создать сайт». */
function brief_onboarding($d) {
  return json_encode(array(
    'goal' => 'site', 'site' => '', 'sphere' => $d['sphere'], 'type' => $d['type'], 'features' => $d['features'],
    'other' => trim($d['other'] . ($d['term'] !== '' ? ' Сроки: ' . $d['term'] . '.' : '') . ($d['budget'] !== '' ? ' Бюджет: ' . $d['budget'] . '.' : '')),
  ), JSON_UNESCAPED_UNICODE);
}

/** Переносит историю гостевой карточки в карточку пользователя и удаляет гостевую. */
function brief_merge_cards($db, $fromId, $toId) {
  if ($fromId === $toId) return;
  $db->prepare('UPDATE client_events SET client_id = ? WHERE client_id = ?')->execute(array($toId, $fromId));
  $db->prepare('UPDATE briefs SET client_id = ? WHERE client_id = ?')->execute(array($toId, $fromId));
  $st = $db->prepare('SELECT site, name, contact FROM clients WHERE id = ?');
  $st->execute(array($fromId));
  $from = $st->fetch();
  if ($from) {
    $db->prepare('UPDATE clients SET site = COALESCE(site, ?), name = COALESCE(name, ?), contact = COALESCE(contact, ?) WHERE id = ?')
      ->execute(array($from['site'], $from['name'], $from['contact'], $toId));
  }
  $db->prepare('DELETE FROM clients WHERE id = ?')->execute(array($fromId));
}
