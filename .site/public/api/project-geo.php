<?php
if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) { http_response_code(404); exit; }

function geo_db($db) {
  $db->exec("CREATE TABLE IF NOT EXISTS geo_queries (
    project_id INTEGER PRIMARY KEY, items TEXT NOT NULL
  )");
  $db->exec("CREATE TABLE IF NOT EXISTS geo_measurements (
    id INTEGER PRIMARY KEY AUTOINCREMENT, project_id INTEGER NOT NULL, date TEXT NOT NULL, fingerprint TEXT NOT NULL,
    rows TEXT NOT NULL, totals TEXT NOT NULL, UNIQUE(project_id, fingerprint)
  )");
}

function geo_project($db, $userId, $projectId) {
  $query = $db->prepare('SELECT id, host FROM projects WHERE id = ? AND user_id = ?');
  $query->execute(array($projectId, $userId));
  $project = $query->fetch();
  if (!$project) out(404, array('error' => 'Проект не найден'));
  return $project;
}

function geo_data($db, $projectId) {
  $query = $db->prepare('SELECT items FROM geo_queries WHERE project_id = ?');
  $query->execute(array($projectId));
  $items = json_decode($query->fetchColumn() ?: '[]', true);
  $query = $db->prepare('SELECT id, date, totals FROM geo_measurements WHERE project_id = ? ORDER BY date DESC, id DESC LIMIT 30');
  $query->execute(array($projectId));
  $measurements = array_map(function ($row) {
    return array('id' => (int)$row['id'], 'date' => $row['date'], 'totals' => json_decode($row['totals'], true));
  }, $query->fetchAll());
  return array('queries' => $items, 'measurements' => $measurements);
}

function geo_clean($value, $max) {
  return is_string($value) ? mb_substr(trim($value), 0, $max) : '';
}

function geo_save_queries($db, $projectId, $values) {
  if (!is_array($values) || count($values) > 100) out(400, array('error' => 'Сохраните до 100 запросов'));
  $queries = array();
  foreach ($values as $entry) {
    if (!is_array($entry)) out(400, array('error' => 'Проверьте список запросов'));
    $question = geo_clean($entry['question'] ?? '', 400);
    $kind = $entry['kind'] ?? '';
    $region = geo_clean($entry['region'] ?? '', 60);
    if ($question === '' || !in_array($kind, array('brand', 'topic', 'custom'), true)) out(400, array('error' => 'Для каждого запроса укажите текст и тип'));
    $queries[mb_strtolower($question . '|' . $region . '|' . $kind)] = array('question' => $question, 'kind' => $kind, 'region' => $region);
  }
  $query = $db->prepare('INSERT INTO geo_queries (project_id, items) VALUES (?, ?) ON CONFLICT(project_id) DO UPDATE SET items = excluded.items');
  $query->execute(array($projectId, json_encode(array_values($queries), JSON_UNESCAPED_UNICODE)));
}

function geo_import($db, $project, $date, $values) {
  $parsed = is_string($date) ? DateTimeImmutable::createFromFormat('!Y-m-d', $date) : false;
  if (!$parsed || $parsed->format('Y-m-d') !== $date || $date > gmdate('Y-m-d')) out(400, array('error' => 'Укажите дату проведённого замера'));
  if (!is_array($values) || !$values || count($values) > 100) out(400, array('error' => 'Один замер должен содержать от 1 до 100 строк'));
  $totals = array('valid' => 0, 'failed' => 0, 'mentions' => 0, 'recommendations' => 0, 'citations' => 0);
  $rows = array();
  foreach (array_values($values) as $index => $entry) {
    $error = 'Строка ' . ($index + 1) . ': ';
    if (!is_array($entry)) out(400, array('error' => $error . 'ожидался объект'));
    $question = geo_clean($entry['question'] ?? '', 400);
    $model = geo_clean($entry['model'] ?? '', 80);
    $region = geo_clean($entry['region'] ?? '', 60);
    $answer = geo_clean($entry['answer'] ?? '', 12000);
    $failure = geo_clean($entry['error'] ?? '', 300);
    if ($question === '' || $model === '' || ($answer === '' && $failure === '') || ($answer !== '' && $failure !== '')) {
      out(400, array('error' => $error . 'нужны запрос, модель и ответ либо текст ошибки'));
    }
    $links = $entry['sources'] ?? array();
    if (!is_array($links) || count($links) > 20) out(400, array('error' => $error . 'до 20 ссылок в sources'));
    $citation = false;
    $sources = array();
    foreach ($links as $link) {
      if (!is_string($link) || strlen($link) > 2000 || !filter_var($link, FILTER_VALIDATE_URL) || !preg_match('~^https?://~i', $link)) {
        out(400, array('error' => $error . 'используйте полные ссылки http или https'));
      }
      $sources[] = $link;
      $host = strtolower(rtrim(parse_url($link, PHP_URL_HOST), '.'));
      if ($host === $project['host'] || str_ends_with($host, '.' . $project['host'])) $citation = true;
    }
    $mention = $entry['mention'] ?? null;
    $recommendation = $entry['recommendation'] ?? null;
    $evidence = geo_clean($entry['evidence'] ?? '', 600);
    if ($failure !== '') {
      $totals['failed']++;
      $citation = false;
      $mention = false;
      $recommendation = false;
    } else {
      if (!is_bool($mention) || !is_bool($recommendation) || ($recommendation && !$mention)) {
        out(400, array('error' => $error . 'укажите true/false для упоминания и рекомендации. Рекомендация предполагает упоминание'));
      }
      if ($mention && ($evidence === '' || mb_stripos($answer, $evidence) === false)) {
        out(400, array('error' => $error . 'приведите точную цитату из ответа в evidence'));
      }
      $totals['valid']++;
      $totals['mentions'] += (int)$mention;
      $totals['recommendations'] += (int)$recommendation;
      $totals['citations'] += (int)$citation;
    }
    $rows[] = array(
      'question' => $question, 'model' => $model, 'region' => $region, 'answer' => $answer,
      'error' => $failure, 'sources' => array_values(array_unique($sources)), 'mention' => $mention,
      'recommendation' => $recommendation, 'citation' => $citation, 'evidence' => $evidence,
    );
  }
  $encoded = json_encode($rows, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
  if (strlen($encoded) > 1000000) out(400, array('error' => 'Разделите импорт на файлы меньше 1 МБ'));
  $query = $db->prepare('INSERT OR IGNORE INTO geo_measurements (project_id, date, fingerprint, rows, totals) VALUES (?, ?, ?, ?, ?)');
  $query->execute(array($project['id'], $date, hash('sha256', $date . '|' . $encoded), $encoded, json_encode($totals)));
}
