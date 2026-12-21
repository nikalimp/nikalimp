<?php
// Бухгалтерия Студии (схема 9). Доступ из HTTP только через studio_handle с ролью admin.
// Данные приходят по SSH из Business/4. Management/Бухгалтерия.md (единый источник правды в NikitOS).
if (!defined('STUDIO_SCHEMA')) { http_response_code(404); exit; }

function studio_finance_schema($db) {
  $db->exec("CREATE TABLE IF NOT EXISTS studio_finance_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    amount REAL NOT NULL,
    currency TEXT NOT NULL,
    rub REAL NOT NULL,
    kind TEXT NOT NULL,
    counterparty TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
  )");
  $db->exec('CREATE INDEX IF NOT EXISTS studio_finance_entries_date ON studio_finance_entries(date DESC, id DESC)');
  $db->exec("CREATE TABLE IF NOT EXISTS studio_finance_subs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    amount REAL,
    currency TEXT NOT NULL,
    monthly_rub REAL NOT NULL DEFAULT 0,
    period TEXT NOT NULL,
    next_date TEXT,
    note TEXT NOT NULL DEFAULT '',
    income INTEGER NOT NULL DEFAULT 0,
    project TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0
  )");
}

/**
 * Импорт Бухгалтерии из плагина NikitOS по SSH (без HTTP-эндпоинта).
 * Полностью обновляет снимок записей и подписок в одной транзакции.
 */
function studio_finance_import($db, $payload) {
  studio_db($db);
  if (!is_array($payload) || ($payload['v'] ?? null) !== 1 ||
      !is_array($payload['entries'] ?? null) || !is_array($payload['subs'] ?? null)) {
    throw new InvalidArgumentException('Неверный формат пакета бухгалтерии');
  }
  $entries = is_array($payload['entries'] ?? null) ? $payload['entries'] : array();
  $subs = is_array($payload['subs'] ?? null) ? $payload['subs'] : array();
  $rates = is_array($payload['rates'] ?? null) ? $payload['rates'] : array();
  $at = studio_ts();

  $db->exec('BEGIN IMMEDIATE');
  try {
    $db->exec('DELETE FROM studio_finance_entries');
    $insE = $db->prepare('INSERT INTO studio_finance_entries(date, amount, currency, rub, kind, counterparty, note, status, sort_order) VALUES(?,?,?,?,?,?,?,?,?)');
    $eCount = 0;
    foreach ($entries as $i => $e) {
      if (!is_array($e) || !is_numeric($e['amount'] ?? null) || !in_array($e['kind'] ?? '', ['income','expense'], true)) throw new InvalidArgumentException('Некорректный платёж');
      $date = trim((string)($e['date'] ?? ''));
      if (!studio_work_date($date)) throw new InvalidArgumentException('Некорректная дата');
      $amount = is_numeric($e['amount'] ?? null) ? (float)$e['amount'] : 0.0;
      $currency = mb_substr(trim((string)($e['currency'] ?? '₽')), 0, 8, 'UTF-8');
      $rub = is_numeric($e['rub'] ?? null) ? (float)$e['rub'] : $amount;
      $kind = ($e['kind'] ?? '') === 'expense' ? 'expense' : 'income';
      $cp = mb_substr(trim((string)($e['counterparty'] ?? '')), 0, 160, 'UTF-8');
      $note = ''; // Личные заметки остаются в локальном реестре.
      $status = mb_substr(trim((string)($e['status'] ?? ($kind === 'income' ? 'получено' : 'оплачено'))), 0, 32, 'UTF-8');
      $insE->execute(array($date, $amount, $currency, $rub, $kind, $cp, $note, $status, (int)$i));
      $eCount++;
    }

    $db->exec('DELETE FROM studio_finance_subs');
    $insS = $db->prepare('INSERT INTO studio_finance_subs(name, amount, currency, monthly_rub, period, next_date, note, income, project, sort_order) VALUES(?,?,?,?,?,?,?,?,?,?)');
    $sCount = 0;
    foreach ($subs as $i => $s) {
      if (!is_array($s)) throw new InvalidArgumentException('Некорректная подписка');
      $name = mb_substr(trim((string)($s['name'] ?? '')), 0, 160, 'UTF-8');
      if ($name === '') throw new InvalidArgumentException('Нет названия подписки');
      $amount = isset($s['amount']) && is_numeric($s['amount']) ? (float)$s['amount'] : null;
      $currency = mb_substr(trim((string)($s['currency'] ?? '₽')), 0, 8, 'UTF-8');
      $monthlyRub = is_numeric($s['monthlyRub'] ?? null) ? (float)$s['monthlyRub'] : 0.0;
      $period = mb_substr(trim((string)($s['period'] ?? 'месяц')), 0, 24, 'UTF-8');
      $next = isset($s['next']) && studio_work_date((string)$s['next']) ? (string)$s['next'] : null;
      $note = ''; // Личные заметки остаются в локальном реестре.
      $income = !empty($s['income']) ? 1 : 0;
      $project = isset($s['project']) && trim((string)$s['project']) !== '' ? mb_substr(trim((string)$s['project']), 0, 160, 'UTF-8') : null;
      $insS->execute(array($name, $amount, $currency, $monthlyRub, $period, $next, $note, $income, $project, (int)$i));
      $sCount++;
    }

    $meta = json_encode(array('rates' => $rates, 'synced_at' => $at), JSON_UNESCAPED_UNICODE);
    $db->prepare("INSERT OR REPLACE INTO studio_meta(k, v) VALUES('finance_meta', ?)")->execute(array($meta));
    $db->exec('COMMIT');
  } catch (Throwable $e) {
    $db->exec('ROLLBACK');
    throw $e;
  }
  return array('entries' => $eCount, 'subs' => $sCount, 'synced_at' => $at);
}

function studio_do_finance($ctx) {
  $db = $ctx['db'];
  $entries = $db->query('SELECT id, date, amount, currency, rub, kind, counterparty, note, status
    FROM studio_finance_entries ORDER BY date DESC, sort_order ASC, id DESC')->fetchAll(PDO::FETCH_ASSOC);
  $subs = $db->query('SELECT id, name, amount, currency, monthly_rub, period, next_date, note, income, project
    FROM studio_finance_subs ORDER BY CASE WHEN next_date IS NULL THEN 1 ELSE 0 END, next_date ASC, sort_order ASC')->fetchAll(PDO::FETCH_ASSOC);

  $metaRaw = $db->query("SELECT v FROM studio_meta WHERE k = 'finance_meta'")->fetchColumn();
  $meta = $metaRaw ? json_decode((string)$metaRaw, true) : array();
  if (!is_array($meta)) $meta = array();

  $incomeReceived = 0.0;
  $incomePending = 0.0;
  $expensePaid = 0.0;
  $expensePending = 0.0;
  foreach ($entries as &$e) {
    $e['id'] = (int)$e['id'];
    $e['amount'] = (float)$e['amount'];
    $e['rub'] = (float)$e['rub'];
    if ($e['kind'] === 'income') {
      if ($e['status'] === 'получено') $incomeReceived += $e['rub'];
      else $incomePending += $e['rub'];
    } else {
      if ($e['status'] === 'оплачено') $expensePaid += $e['rub'];
      else $expensePending += $e['rub'];
    }
  }
  unset($e);

  $subsExpenseMonth = 0.0;
  $subsIncomeMonth = 0.0;
  foreach ($subs as &$s) {
    $s['id'] = (int)$s['id'];
    $s['amount'] = $s['amount'] !== null ? (float)$s['amount'] : null;
    $s['monthly_rub'] = (float)$s['monthly_rub'];
    $s['income'] = (bool)$s['income'];
    if ($s['income']) $subsIncomeMonth += $s['monthly_rub'];
    else $subsExpenseMonth += $s['monthly_rub'];
  }
  unset($s);

  return array(
    'entries' => $entries,
    'subs' => $subs,
    'rates' => isset($meta['rates']) && is_array($meta['rates']) ? $meta['rates'] : new stdClass(),
    'synced_at' => isset($meta['synced_at']) ? $meta['synced_at'] : null,
    'totals' => array(
      'income_received' => round($incomeReceived, 2),
      'income_pending' => round($incomePending, 2),
      'expense_paid' => round($expensePaid, 2),
      'expense_pending' => round($expensePending, 2),
      'profit' => round($incomeReceived - $expensePaid, 2),
      'subs_expense_month' => round($subsExpenseMonth, 2),
      'subs_income_month' => round($subsIncomeMonth, 2),
    ),
  );
}
