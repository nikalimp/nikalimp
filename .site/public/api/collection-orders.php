<?php
// Веб-вызовы идут через account.php. Напрямую доступно только оператору по SSH (PHP CLI).
if (realpath(isset($_SERVER['SCRIPT_FILENAME']) ? $_SERVER['SCRIPT_FILENAME'] : '') === __FILE__ && PHP_SAPI !== 'cli') {
  http_response_code(404);
  exit;
}

function collection_catalog() {
  static $catalog;
  if ($catalog === null) {
    $catalog = json_decode(file_get_contents(dirname(__DIR__) . '/collection-catalog.json'), true);
  }
  return is_array($catalog) ? $catalog : array();
}

function account_services() {
  return array(
    'analytics' => 'Подключить аналитику (Вебмастер и Search Console)', 'collections' => 'Настроить коллекции страниц',
    'news' => 'Настроить новости', 'blog' => 'Настроить блог и контент-план', 'audit-review' => 'Разбор аудита с экспертом', 'audit-fix' => 'Исправить ошибки аудита',
    'geo' => 'Замер видимости в нейросетях', 'semantics' => 'Собрать семантику', 'site' => 'Создать сайт',
  );
}

function collection_orders_db($db) {
  $db->exec("CREATE TABLE IF NOT EXISTS collection_orders (
    user_id INTEGER NOT NULL, project_id INTEGER NOT NULL, item TEXT NOT NULL,
    ready INTEGER NOT NULL DEFAULT 0, operation TEXT, phase TEXT, note TEXT, selection TEXT,
    batch TEXT, finished_at TEXT, PRIMARY KEY (user_id, project_id, item)
  )");
}

function collection_rows($db, $userId) {
  $query = $db->prepare("SELECT c.*, p.host FROM collection_orders c LEFT JOIN projects p ON p.id = c.project_id AND p.user_id = c.user_id
    WHERE c.user_id = ? AND (c.project_id = 0 OR p.id IS NOT NULL) ORDER BY c.project_id, c.item");
  $query->execute(array($userId));
  $catalog = collection_catalog();
  $services = account_services();
  return array_values(array_map(function ($row) use ($catalog, $services) {
    $isService = strpos($row['item'], 'service:') === 0;
    $title = $isService ? ($services[substr($row['item'], 8)] ?? null) : ($catalog[$row['item']]['title'] ?? null);
    return array(
      'projectId' => (int)$row['project_id'], 'host' => $row['host'], 'item' => $row['item'],
      'title' => $title ?? $row['item'], 'ready' => (bool)$row['ready'], 'operation' => $row['operation'],
      'phase' => $row['phase'], 'finishedAt' => $row['finished_at'], 'note' => $row['note'], 'selection' => $row['selection'],
    );
  }, $query->fetchAll()));
}

function collection_update($db, $userId, $projectId, $item, $command, $note, $expectedSelection) {
  $db->exec('BEGIN IMMEDIATE');
  try {
    $args = array($userId, $projectId, $item);
    $db->prepare('INSERT OR IGNORE INTO collection_orders (user_id, project_id, item) VALUES (?, ?, ?)')->execute($args);
    $query = $db->prepare('SELECT ready, phase, selection FROM collection_orders WHERE user_id = ? AND project_id = ? AND item = ?');
    $query->execute($args);
    $row = $query->fetch();
    $key = ' WHERE user_id = ? AND project_id = ? AND item = ?';
    if ($row['phase'] !== 'working') {
      if ($command === 'choose' && $row['phase'] !== 'selected') {
        $operation = strpos($item, 'service:') === 0 ? 'service' : ($row['ready'] ? 'update' : 'add');
        $db->prepare('UPDATE collection_orders SET phase = ?, operation = ?, selection = ?, note = ?' . $key)
          ->execute(array_merge(array('selected', $operation, bin2hex(random_bytes(12)), $note), $args));
      } elseif ($command === 'remove' && $row['phase'] === 'selected' && $row['selection'] === $expectedSelection) {
        $db->prepare('UPDATE collection_orders SET phase = NULL, operation = NULL, selection = NULL, note = NULL' . $key)->execute($args);
      } elseif ($command === 'ready' || $command === 'unready') {
        $db->prepare('UPDATE collection_orders SET ready = ?, phase = NULL, operation = NULL, selection = NULL, note = NULL, finished_at = NULL' . $key)
          ->execute(array_merge(array($command === 'ready' ? 1 : 0), $args));
      }
    }
    $db->exec('COMMIT');
  } catch (Throwable $error) {
    $db->exec('ROLLBACK');
    throw $error;
  }
}

// Повтор после обрыва соединения использует тот же номер для неизменившейся корзины.
function collection_submit($db, $user, $selection) {
  $db->exec('BEGIN IMMEDIATE');
  try {
    $items = array_values(array_filter(collection_rows($db, $user['id']), function ($row) use ($selection) {
      return $row['phase'] === 'selected' && in_array($row['selection'], $selection, true);
    }));
    if (!$items) {
      $db->exec('COMMIT');
      return;
    }
    $batch = substr(hash('sha256', implode('|', array_column($items, 'selection'))), 0, 16);
    $prefixes = array('add' => 'Добавить', 'update' => 'Обновить', 'service' => 'Настроить');
    $tasks = array();
    foreach ($items as $row) {
      $project = $row['host'] ? $row['host'] . ' (#' . $row['projectId'] . ')' : 'Без проекта';
      $tasks[] = $project . ' — ' . $prefixes[$row['operation']] . ': ' . $row['title'] . ($row['note'] ? ' (' . $row['note'] . ')' : '');
    }
    collection_lead($user, $batch, $tasks);
    $query = $db->prepare("UPDATE collection_orders SET phase = 'working', batch = ?, finished_at = NULL WHERE user_id = ? AND selection = ?");
    foreach ($items as $row) $query->execute(array($batch, $user['id'], $row['selection']));
    $db->exec('COMMIT');
    if (function_exists('studio_notify_order')) studio_notify_order($user, $batch, $tasks);
  } catch (Throwable $error) {
    $db->exec('ROLLBACK');
    throw $error;
  }
}

function collection_lead($user, $batch, $tasks) {
  @mkdir(LEADS_DIR, 0700, true);
  $file = fopen(LEADS_DIR . '/leads.jsonl', 'a+');
  if (!$file) throw new RuntimeException('Не удалось открыть журнал заявок');
  try {
    if (!flock($file, LOCK_EX)) throw new RuntimeException('Не удалось заблокировать журнал заявок');
    rewind($file);
    $needle = '"order_id":"' . $batch . '"';
    while (($line = fgets($file)) !== false) {
      if (strpos($line, $needle) !== false && isset(json_decode($line, true)['order_id'])) return;
    }
    $contact = acc_contact($user);
    $name = $user['name'] ?: ($user['tg_name'] ?: 'Пользователь кабинета');
    $lead = array(
      'time' => (new DateTimeImmutable())->format('Y-m-d\TH:i:s.uP'), 'name' => $name, 'contact' => $contact, 'site' => '',
      'offer' => 'account-cart', 'page' => '/account/', 'order_id' => $batch,
      'task' => 'Заказ № ' . $batch . "\n" . implode("\n", $tasks),
    );
    $line = json_encode($lead, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE) . "\n";
    $size = ftell($file);
    if (fwrite($file, $line) !== strlen($line) || !fflush($file)) {
      ftruncate($file, $size);
      throw new RuntimeException('Не удалось записать заказ в журнал');
    }
  } finally {
    fclose($file);
  }
}

function collection_complete($db, $batch, $projectId, $item) {
  $sql = "UPDATE collection_orders SET ready = 1, phase = 'finished', finished_at = ? WHERE batch = ? AND phase = 'working'";
  $params = array(gmdate('Y-m-d'), $batch);
  if ($projectId !== null) { $sql .= ' AND project_id = ?'; $params[] = $projectId; }
  if ($item !== null) { $sql .= ' AND item = ?'; $params[] = $item; }
  $query = $db->prepare($sql);
  $query->execute($params);
  return $query->rowCount();
}

if (PHP_SAPI === 'cli' && realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) {
  require __DIR__ . '/account-lib.php';
  $batch = $argv[2] ?? '';
  if (($argv[1] ?? '') !== 'complete' || !preg_match('/^[a-f0-9]{16}$/D', $batch) || count($argv) > 5) {
    fwrite(STDERR, "Использование: php collection-orders.php complete <номер> [проект] [идентификатор коллекции]\n");
    exit(1);
  }
  $db = acc_db();
  collection_orders_db($db);
  echo "Готовых позиций: " . collection_complete($db, $batch, isset($argv[3]) ? (int)$argv[3] : null, $argv[4] ?? null) . PHP_EOL;
}
