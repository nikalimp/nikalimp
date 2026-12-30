<?php
// Уведомления команды Студии в Telegram-группу через воркер @nikalimpbot (/tg/notify).
// Секрет bot_secret и адрес воркера берутся из data/account/config.php.
if (basename(isset($_SERVER['SCRIPT_FILENAME']) ? $_SERVER['SCRIPT_FILENAME'] : '') === basename(__FILE__)) { http_response_code(404); exit; }
// Файл одинаковый в nikalimp/cabinet и nikalimp/nikalimp (.site/public/api): правьте оба.
require_once __DIR__ . '/studio-source.php';

function studio_group_chat_id($cfg = null) {
  if ($cfg === null) $cfg = function_exists('acc_cfg') ? acc_cfg() : array();
  if (array_key_exists('studio_group_chat_id', $cfg)) {
    $v = $cfg['studio_group_chat_id'];
    if ($v === false || $v === null || trim((string)$v) === '') return '';
    return trim((string)$v);
  }
  return '-1005848618342';
}

function studio_dm_chat_id($cfg = null) {
  if ($cfg === null) $cfg = function_exists('acc_cfg') ? acc_cfg() : array();
  if (array_key_exists('studio_dm_chat_id', $cfg)) {
    $v = $cfg['studio_dm_chat_id'];
    if ($v === false || $v === null || trim((string)$v) === '') return '';
    return trim((string)$v);
  }
  return '333259880';
}

function studio_master_chat_ids($cfg = null) {
  return array_values(array_filter(array(studio_group_chat_id($cfg), studio_dm_chat_id($cfg)), function ($v) {
    return $v !== '';
  }));
}

function studio_is_web_master_chat($chatId) {
  return preg_match('/^web:[1-9]\d{0,9}$/D', trim((string)$chatId)) === 1;
}

function studio_is_master_chat($chatId, $cfg = null) {
  $id = trim((string)$chatId);
  return $id !== '' && (in_array($id, studio_master_chat_ids($cfg), true) || studio_is_web_master_chat($id));
}

function studio_tg_escape($s) {
  return htmlspecialchars((string)$s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function studio_tg_cut($s, $max) {
  $s = trim((string)$s);
  if ($s === '') return '';
  // Только по символам: обрезка по байтам ломает кириллицу, и Telegram отклоняет сообщение
  return mb_strlen($s, 'UTF-8') > $max ? rtrim(mb_substr($s, 0, $max - 1, 'UTF-8')) . '…' : $s;
}

/**
 * Отправляет HTML-сообщение в рабочую группу команды через воркер @nikalimpbot.
 * Никогда не выбрасывает исключений и не ломает основной запрос.
 */
function studio_tg_notify($text, $opts = array()) {
  $text = trim((string)$text);
  if ($text === '') return array('ok' => false, 'skipped' => true);

  $cfg = function_exists('acc_cfg') ? acc_cfg() : array();
  $chatId = isset($opts['chat_id']) && trim((string)$opts['chat_id']) !== ''
    ? trim((string)$opts['chat_id'])
    : studio_group_chat_id($cfg);
  if ($chatId === '') return array('ok' => false, 'skipped' => true);

  $payload = array(
    'chat_id' => $chatId,
    'text' => $text,
    'parse_mode' => isset($opts['parse_mode']) ? (string)$opts['parse_mode'] : 'HTML',
    'disable_web_page_preview' => array_key_exists('disable_web_page_preview', $opts) ? (bool)$opts['disable_web_page_preview'] : true,
  );
  if (!empty($opts['reply_to_message_id']) && is_numeric($opts['reply_to_message_id'])) {
    $payload['reply_to_message_id'] = (int)$opts['reply_to_message_id'];
  }
  if (!empty($opts['reply_markup'])) $payload['reply_markup'] = $opts['reply_markup'];
  // Топик группы, rich-сообщение, тихая отправка и правка готового сообщения — см. /tg/notify в .bot/worker.js
  foreach (array('topic', 'rich_html', 'action') as $k) if (!empty($opts[$k])) $payload[$k] = (string)$opts[$k];
  if (!empty($opts['message_id'])) $payload['message_id'] = (int)$opts['message_id'];
  if (!empty($opts['silent'])) $payload['disable_notification'] = true;

  if (isset($GLOBALS['STUDIO_NOTIFY_HOOK']) && is_callable($GLOBALS['STUDIO_NOTIFY_HOOK'])) {
    try {
      $res = call_user_func($GLOBALS['STUDIO_NOTIFY_HOOK'], $payload);
      return is_array($res) ? $res : array('ok' => true, 'message_id' => null);
    } catch (Throwable $e) {
      return array('ok' => false, 'error' => $e->getMessage());
    }
  }

  $secret = (string)acc_v($cfg['bot_secret'], '');
  if ($secret === '') return array('ok' => false, 'skipped' => true);
  $worker = rtrim((string)acc_v($cfg['bot_worker_url'], 'https://telegram-notify-mcp.nikitaaalimpiev.workers.dev'), '/');
  $url = $worker . '/tg/notify';
  $body = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

  try {
    if (function_exists('curl_init')) {
      $ch = curl_init($url);
      curl_setopt_array($ch, array(
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => isset($opts['timeout']) ? (int)$opts['timeout'] : 4,
        CURLOPT_CONNECTTIMEOUT => 3,
        CURLOPT_HTTPHEADER => array(
          'Content-Type: application/json',
          'X-Bot-Secret: ' . $secret,
        ),
        CURLOPT_POSTFIELDS => $body,
      ));
      $raw = curl_exec($ch);
      $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
      curl_close($ch);
      if ($raw === false || $code < 200 || $code >= 300) {
        return array('ok' => false, 'error' => 'HTTP ' . $code);
      }
      $dec = json_decode($raw, true);
      return is_array($dec) ? $dec : array('ok' => true);
    }
    $ctx = stream_context_create(array(
      'http' => array(
        'method' => 'POST',
        'header' => "Content-Type: application/json\r\nX-Bot-Secret: " . $secret . "\r\n",
        'content' => $body,
        'timeout' => 4,
        'ignore_errors' => true,
      ),
    ));
    $raw = @file_get_contents($url, false, $ctx);
    if ($raw === false) return array('ok' => false, 'error' => 'network');
    $dec = json_decode($raw, true);
    return is_array($dec) ? $dec : array('ok' => true);
  } catch (Throwable $e) {
    return array('ok' => false, 'error' => $e->getMessage());
  }
}

/** Показывает статус «печатает…» в рабочей группе команды через воркер @nikalimpbot. */
function studio_tg_typing($opts = array()) {
  $cfg = function_exists('acc_cfg') ? acc_cfg() : array();
  $chatId = isset($opts['chat_id']) && trim((string)$opts['chat_id']) !== ''
    ? trim((string)$opts['chat_id'])
    : studio_group_chat_id($cfg);
  if ($chatId === '') return array('ok' => false, 'skipped' => true);

  $payload = array('chat_id' => $chatId, 'action' => 'typing');
  if (isset($GLOBALS['STUDIO_NOTIFY_HOOK']) && is_callable($GLOBALS['STUDIO_NOTIFY_HOOK'])) {
    try {
      $res = call_user_func($GLOBALS['STUDIO_NOTIFY_HOOK'], $payload);
      return is_array($res) ? $res : array('ok' => true);
    } catch (Throwable $e) {
      return array('ok' => false, 'error' => $e->getMessage());
    }
  }

  $secret = (string)acc_v($cfg['bot_secret'], '');
  if ($secret === '') return array('ok' => false, 'skipped' => true);
  $worker = rtrim((string)acc_v($cfg['bot_worker_url'], 'https://telegram-notify-mcp.nikitaaalimpiev.workers.dev'), '/');
  $url = $worker . '/tg/notify';
  $body = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  try {
    if (function_exists('curl_init')) {
      $ch = curl_init($url);
      curl_setopt_array($ch, array(
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 3,
        CURLOPT_CONNECTTIMEOUT => 2,
        CURLOPT_HTTPHEADER => array('Content-Type: application/json', 'X-Bot-Secret: ' . $secret),
        CURLOPT_POSTFIELDS => $body,
      ));
      $raw = curl_exec($ch);
      $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
      curl_close($ch);
      if ($raw === false || $code < 200 || $code >= 300) return array('ok' => false, 'error' => 'HTTP ' . $code);
      $dec = json_decode($raw, true);
      return is_array($dec) ? $dec : array('ok' => true);
    }
    return array('ok' => false, 'skipped' => true);
  } catch (Throwable $e) {
    return array('ok' => false, 'error' => $e->getMessage());
  }
}

// --- Вид уведомлений: без эмодзи, жирного текста и подписей. Первая строка — кто и что ------------------------

/** Ссылка внутри строки уведомления. Остальные строки экранируются. */
function studio_tg_link($url, $label) {
  return array('html' => '<a href="' . studio_tg_escape($url) . '">' . studio_tg_escape($label) . '</a>');
}

/** Контакт: числовой Telegram ID показываем ссылкой «Написать в Telegram», остальное — как есть. */
function studio_tg_contact($contact) {
  $c = trim((string)$contact);
  return strpos($c, 'tg://') === 0 ? studio_tg_link($c, 'Написать в Telegram') : $c;
}

/** Дата по Москве: «29 декабря, 17:49». */
function studio_tg_date($ts, $time = true) {
  $t = is_numeric($ts) ? (int)$ts : strtotime((string)$ts);
  if (!$t) return '';
  $months = array('января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря');
  $m = $t + 10800;
  return gmdate('j', $m) . ' ' . $months[(int)gmdate('n', $m) - 1] . ($time ? ', ' . gmdate('H:i', $m) : '');
}

/**
 * Собирает сообщение: $blocks — абзацы, каждый — список строк (строка или studio_tg_link).
 * $opts: table [[ячейки], …] с заголовком в первой строке, details [заголовок, строки], open — раздел кабинета.
 * Возвращает [обычный HTML, rich HTML]. Обычный текст уходит, если Telegram не принял rich-сообщение.
 */
function studio_tg_compose($blocks, $opts = array()) {
  $line = function ($x) { return is_array($x) ? $x['html'] : nl2br(studio_tg_escape($x), false); };
  $plain = array();
  $rich = '';
  foreach ($blocks as $b) {
    $rows = array_map($line, array_values(array_filter((array)$b, function ($x) { return is_array($x) || trim((string)$x) !== ''; })));
    if (!$rows) continue;
    $plain[] = str_replace('<br>', '', implode("\n", $rows));
    $rich .= '<p>' . implode('<br>', $rows) . '</p>';
  }
  if (!empty($opts['table'])) {
    $rows = array();
    $rich .= '<table compact>';
    foreach (array_values($opts['table']) as $i => $r) {
      $tag = $i ? 'td' : 'th';
      $rich .= '<tr>';
      foreach ($r as $j => $cell) $rich .= '<' . $tag . ($j ? ' align="right"' : '') . '>' . $line($cell) . '</' . $tag . '>';
      $rich .= '</tr>';
      if ($i) $rows[] = implode(', ', array_map($line, $r));
    }
    $rich .= '</table>';
    $plain[] = implode("\n", $rows);
  }
  if (!empty($opts['details'][1])) {
    list($title, $items) = $opts['details'];
    $items = array_map($line, $items);
    $plain[] = studio_tg_escape($title) . "\n<blockquote expandable>" . str_replace('<br>', '', implode("\n", $items)) . '</blockquote>';
    $rich .= '<details><summary>' . studio_tg_escape($title) . '</summary><ul><li>' . implode('</li><li>', $items) . '</li></ul></details>';
  }
  if (!empty($opts['open'])) {
    $url = studio_tg_escape('https://cabinet.nikalimp.ru/' . $opts['open']);
    $plain[] = '<a href="' . $url . '">Открыть</a>';
    $rich .= '<tg-button-row><tg-button type="url" url="' . $url . '">Открыть</tg-button></tg-button-row>';
  }
  return array(implode("\n\n", $plain), $rich);
}

/** Отправляет уведомление в топик. $opts['archived_at'] — старое событие: дата в тексте и без звука. */
function studio_tg_post($topic, $blocks, $compose = array(), $opts = array()) {
  if (!empty($opts['archived_at'])) {
    $blocks[] = array(studio_tg_date($opts['archived_at']));
    $opts['silent'] = true;
  }
  list($text, $rich) = studio_tg_compose($blocks, $compose);
  return studio_tg_notify($text, array('topic' => $topic, 'rich_html' => $rich) + $opts);
}

/** «Источник: поиск, google.com, вход через /services/». Для старых заявок без данных строки нет. */
function studio_tg_source($lead, $opts = array()) {
  if (!function_exists('studio_lead_source')) return '';
  $s = isset($lead['source']['channel_label']) ? $lead['source'] : studio_lead_source($lead);
  if (!$s['known']) return empty($opts['archived_at']) ? 'Источник: неизвестен' : '';
  $label = str_replace(': ', ', ', $s['channel_label']);
  $label = mb_strtolower(mb_substr($label, 0, 1, 'UTF-8'), 'UTF-8') . mb_substr($label, 1, null, 'UTF-8');
  return 'Источник: ' . $label . ($s['landing'] !== null ? ', вход через ' . $s['landing'] : '');
}

/** Имя человека. Пусто — «Без имени». */
function studio_tg_name($name) {
  $n = trim((string)$name);
  return $n === '' ? 'Без имени' : $n;
}

function studio_notify_lead($lead, $opts = array()) {
  $kinds = array('site' => 'заявка на сайт', 'support' => 'заявка на поддержку', 'startup' => 'стартап в каталог',
    'backlog-idea' => 'идея для бэклога', 'brief-site' => 'бриф на сайт', 'account-site' => 'хочет новый сайт');
  $offer = (string)($lead['offer'] ?? '');
  $kind = $kinds[$offer] ?? ('заявка с сайта' . ($offer !== '' ? ', ' . $offer : ''));
  $page = (string)($lead['page'] ?? '');
  return studio_tg_post('leads', array(
    array(($offer === 'backlog-idea' ? 'Посетитель' : studio_tg_name($lead['name'] ?? '')) . ', ' . $kind),
    array(studio_tg_contact($lead['contact'] ?? ''), $lead['site'] ?? '', studio_tg_cut($lead['task'] ?? '', 600)),
    array($page !== '' && $page !== '/' && $page !== '/account/' ? 'Страница: nikalimp.ru' . $page : '', studio_tg_source($lead, $opts)),
  ), array('open' => '#leads'), $opts);
}

function studio_notify_brief($d, $user = null, $source = null) {
  $name = !empty($d['name']) ? $d['name'] : ($user ? ($user['name'] ?: $user['tg_name']) : '');
  $contact = !empty($d['telegram']) ? '@' . ltrim($d['telegram'], '@') : ($user ? acc_contact($user) : '');
  $terms = array();
  if (!empty($d['budget'])) $terms[] = 'Бюджет: ' . $d['budget'];
  if (!empty($d['term'])) $terms[] = 'Срок: ' . $d['term'];
  return studio_tg_post('leads', array(
    array(studio_tg_name($name) . ', бриф на сайт'),
    array(studio_tg_contact($contact), $d['current'] ?? ''),
    array_merge(array(implode(', ', array_filter(array($d['type'] ?? '', $d['sphere'] ?? '')))), $terms, array(studio_tg_cut($d['other'] ?? '', 400))),
    array($source === null ? '' : studio_tg_source($source)),
  ), array('open' => '#leads'));
}

function studio_notify_booking($b, $opts = array()) {
  $contact = studio_tg_contact($b['telegram'] ?? '');
  $noMeet = empty($b['meet']) && empty($b['invite']) && empty($opts['archived_at']);
  return studio_tg_post('leads', array(
    array(studio_tg_name($b['name'] ?? '') . ', консультация ' . studio_tg_date($b['date'] . 'T12:00:00Z', false) . ' в ' . $b['slot'] . ' МСК'),
    array($contact, $b['email'] ?? '', studio_tg_cut($b['topic'] ?? '', 400), $b['meet'] ?? ''),
    array($noMeet ? 'Встреча не попала в календарь. Отправьте ссылку клиенту вручную.' : '', studio_tg_source($b, $opts)),
  ), array('open' => '#leads'), $opts);
}

/** Заказ из кабинета — всегда отдельное сообщение: правка карточки человека не присылает уведомление. */
function studio_notify_order($user, $tasks, $site = '', $opts = array()) {
  if (function_exists('studio_is_staff') && studio_is_staff($user)) return array('ok' => false, 'skipped' => true);
  $name = !empty($user['name']) ? $user['name'] : ($user['tg_name'] ?? '');
  $lines = array_map(function ($t) { return studio_tg_cut($t, 300); }, array_slice(array_values((array)$tasks), 0, 12));
  return studio_tg_post('leads', array(
    array(studio_tg_name($name) . ', заказ в кабинете'),
    array(studio_tg_contact(function_exists('acc_contact') ? acc_contact($user) : ''), $site),
    $lines,
  ), array('open' => '#leads'), $opts);
}

/** Итоги внутренней встречи → топик Records. Первые три строки саммари видны сразу, остальное свёрнуто. */
function studio_notify_call($call, $tasks = array(), $staffById = array(), $opts = array()) {
  $summary = trim((string)($call['summary'] ?? ''));
  if ($summary === '' && empty($tasks)) return array('ok' => false, 'skipped' => true);
  $lines = array();
  foreach (preg_split('/\R/u', $summary) as $l) {
    $l = trim(preg_replace('/^\s*(?:[-*•]|#{1,6})\s*/u', '', str_replace(array('**', '__'), '', $l)));
    if ($l !== '') $lines[] = $l;
  }
  $byOwner = array();
  foreach (array_slice((array)$tasks, 0, 15) as $t) {
    $owner = 'Без ответственного';
    if (!empty($t['owner_name'])) $owner = $t['owner_name'];
    elseif (!empty($t['owner_id']) && isset($staffById[(int)$t['owner_id']])) $owner = $staffById[(int)$t['owner_id']]['name'];
    elseif (function_exists('studio_task_who') && studio_task_who($t) !== null) $owner = studio_task_who($t) === 'alena' ? 'Алёна' : 'Ник';
    $due = !empty($t['due']) ? ', до ' . studio_tg_date($t['due'] . 'T12:00:00Z', false) : '';
    $byOwner[$owner][] = studio_tg_cut($t['title'] ?? '', 180) . $due;
  }
  $date = trim((string)($call['call_date'] ?? ''));
  $min = !empty($call['duration_sec']) ? (int)round($call['duration_sec'] / 60) : 0;
  $blocks = array(
    array(trim((string)($call['title'] ?? '')) . ($date !== '' ? ', ' . studio_tg_date($date . 'T12:00:00Z', false) : '') . ($min ? ', ' . $min . ' мин' : '')),
    array_slice($lines, 0, 3),
  );
  foreach ($byOwner as $owner => $items) $blocks[] = array_merge(array($owner), $items);
  return studio_tg_post('records', $blocks, array(
    'details' => array('Подробности встречи', array_slice($lines, 3, 60)), 'open' => '#studio/calls',
  ), $opts);
}

function studio_notify_reports_ready($master, $opts = array()) {
  if (!is_array($master) || empty($master['id'])) return array('ok' => false, 'skipped' => true);
  $id = (string)$master['id'];
  $period = trim((string)($master['period'] ?? $master['date'] ?? ''));
  $kind = ($master['source'] ?? '') === 'monthly' ? 'Месячный отчёт' : 'Недельный отчёт';
  $archive = !empty($opts['archived_at']);
  $rows = isset($master['rows']) && is_array($master['rows']) ? $master['rows'] : array();
  $table = array(array('Проект', 'Клики', 'Изменение'));
  $pdf = array();
  foreach ($rows as $row) {
    if (!is_array($row) || empty($row['host'])) continue;
    $name = trim((string)($row['projectName'] ?? $row['host']));
    $cur = null;
    $prev = null;
    foreach (array('googleClicks', 'yandexClicks') as $k) {
      if (!isset($row[$k]['cur'])) continue;
      $cur = (int)$cur + (int)$row[$k]['cur'];
      // Нет прошлого значения хотя бы у одного поисковика — изменение не считаем
      $prev = $prev === false || !isset($row[$k]['prev']) ? false : (int)$prev + (int)$row[$k]['prev'];
    }
    $delta = $cur !== null && $prev ? (int)round(($cur - $prev) / $prev * 100) : null;
    $table[] = array($name, $cur === null ? 'нет данных' : (string)$cur, $delta === null ? 'нет данных' : ($delta > 0 ? '+' : ($delta < 0 ? '−' : '')) . abs($delta) . '%');
    if (!empty($row['hasPdf']) || (function_exists('reports_has_pdf') && reports_has_pdf($row['host'], $id))) {
      $pdf[] = studio_tg_link('https://cabinet.nikalimp.ru/api/account.php?a=report_pdf&host=' . rawurlencode((string)$row['host']) . '&id=' . rawurlencode($id), $name . ', PDF');
    }
  }
  return studio_tg_post('reports', array(
    array($kind . ($period !== '' ? ', ' . $period : '')),
    array($archive ? '' : '@pakshhi, отчёты в кабинете. Проектов: ' . count($rows)),
    $pdf,
  ), array('table' => count($table) > 1 ? $table : null, 'open' => '#reports'), $opts);
}
