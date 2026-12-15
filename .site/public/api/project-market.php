<?php
if (realpath(isset($_SERVER['SCRIPT_FILENAME']) ? $_SERVER['SCRIPT_FILENAME'] : '') === __FILE__) {
  http_response_code(404);
  exit;
}

function market_db($db) {
  $db->exec("CREATE TABLE IF NOT EXISTS project_queries (
    project_id INTEGER PRIMARY KEY,
    items TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )");
  $db->exec("CREATE TABLE IF NOT EXISTS project_competitors (
    project_id INTEGER PRIMARY KEY,
    items TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )");
}

function market_clean($value, $max) {
  return is_string($value) ? mb_substr(trim($value), 0, $max) : '';
}

function market_norm_domain($raw) {
  $s = strtolower(trim((string)$raw));
  $s = preg_replace('~^https?://~i', '', $s);
  $s = preg_replace('~^www\.~i', '', $s);
  $s = preg_replace('~/.*$~', '', $s);
  $s = rtrim($s, '.');
  if ($s === '' || strlen($s) > 200 || !preg_match('~^[a-z0-9а-яё.-]+\.[a-zа-яё]{2,}$~iu', $s)) return '';
  return $s;
}

function market_queries_get($db, $projectId) {
  $st = $db->prepare('SELECT items FROM project_queries WHERE project_id = ?');
  $st->execute(array($projectId));
  $raw = $st->fetchColumn();
  $items = $raw ? json_decode($raw, true) : array();
  return is_array($items) ? $items : array();
}

function market_competitors_get($db, $projectId) {
  $st = $db->prepare('SELECT items FROM project_competitors WHERE project_id = ?');
  $st->execute(array($projectId));
  $raw = $st->fetchColumn();
  $items = $raw ? json_decode($raw, true) : array();
  return is_array($items) ? $items : array();
}

function market_queries_save($db, $projectId, $values) {
  if (!is_array($values) || count($values) > 500) {
    out(400, array('error' => 'Можно сохранить до 500 запросов'));
  }
  $allowedKinds = array('commercial', 'info', 'brand', 'geo');
  $allowedPriorities = array('high', 'mid', 'low');
  $allowedSources = array('manual', 'gsc', 'yandex', 'wordstat', 'client', 'audit');
  $allowedStatuses = array('active', 'covered', 'paused');
  $today = date('Y-m-d');
  $out = array();
  foreach ($values as $entry) {
    if (!is_array($entry)) continue;
    $text = market_clean(isset($entry['text']) ? $entry['text'] : '', 400);
    if ($text === '') continue;
    $key = mb_strtolower($text);
    $kind = isset($entry['kind']) && in_array($entry['kind'], $allowedKinds, true) ? $entry['kind'] : 'commercial';
    $priority = isset($entry['priority']) && in_array($entry['priority'], $allowedPriorities, true) ? $entry['priority'] : 'mid';
    $source = isset($entry['source']) && in_array($entry['source'], $allowedSources, true) ? $entry['source'] : 'client';
    $status = isset($entry['status']) && in_array($entry['status'], $allowedStatuses, true) ? $entry['status'] : 'active';
    $out[$key] = array(
      'text' => $text,
      'kind' => $kind,
      'cluster' => market_clean(isset($entry['cluster']) ? $entry['cluster'] : '', 120),
      'region' => market_clean(isset($entry['region']) ? $entry['region'] : '', 80),
      'priority' => $priority,
      'source' => $source,
      'targetUrl' => market_clean(isset($entry['targetUrl']) ? $entry['targetUrl'] : '', 500),
      'status' => $status,
      'addedAt' => market_clean(isset($entry['addedAt']) ? $entry['addedAt'] : '', 40) ?: $today,
    );
  }
  $list = array_values($out);
  $now = date('c');
  $st = $db->prepare('INSERT INTO project_queries (project_id, items, updated_at) VALUES (?, ?, ?) ON CONFLICT(project_id) DO UPDATE SET items = excluded.items, updated_at = excluded.updated_at');
  $st->execute(array($projectId, json_encode($list, JSON_UNESCAPED_UNICODE), $now));
  return $list;
}

function market_competitors_save($db, $projectId, $values) {
  if (!is_array($values) || count($values) > 50) {
    out(400, array('error' => 'Можно сохранить до 50 конкурентов'));
  }
  $allowedKinds = array('direct', 'indirect', 'serp', 'ai');
  $allowedSources = array('manual', 'client', 'audit');
  $today = date('Y-m-d');
  $out = array();
  foreach ($values as $entry) {
    if (!is_array($entry)) continue;
    $domain = market_norm_domain(isset($entry['domain']) ? $entry['domain'] : '');
    if ($domain === '') continue;
    $kind = isset($entry['kind']) && in_array($entry['kind'], $allowedKinds, true) ? $entry['kind'] : 'direct';
    $source = isset($entry['source']) && in_array($entry['source'], $allowedSources, true) ? $entry['source'] : 'client';
    $out[$domain] = array(
      'domain' => $domain,
      'name' => market_clean(isset($entry['name']) ? $entry['name'] : '', 200),
      'kind' => $kind,
      'note' => market_clean(isset($entry['note']) ? $entry['note'] : '', 500),
      'source' => $source,
      'addedAt' => market_clean(isset($entry['addedAt']) ? $entry['addedAt'] : '', 40) ?: $today,
    );
  }
  $list = array_values($out);
  $now = date('c');
  $st = $db->prepare('INSERT INTO project_competitors (project_id, items, updated_at) VALUES (?, ?, ?) ON CONFLICT(project_id) DO UPDATE SET items = excluded.items, updated_at = excluded.updated_at');
  $st->execute(array($projectId, json_encode($list, JSON_UNESCAPED_UNICODE), $now));
  return $list;
}
