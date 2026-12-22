<?php
// Уведомления команды Студии в Telegram-группу через воркер @nikalimpbot (/tg/notify).
// Секрет bot_secret и адрес воркера берутся из data/account/config.php.
if (basename(isset($_SERVER['SCRIPT_FILENAME']) ? $_SERVER['SCRIPT_FILENAME'] : '') === basename(__FILE__)) { http_response_code(404); exit; }

function studio_group_chat_id($cfg = null) {
  if ($cfg === null) $cfg = function_exists('acc_cfg') ? acc_cfg() : array();
  if (array_key_exists('studio_group_chat_id', $cfg)) {
    $v = $cfg['studio_group_chat_id'];
    if ($v === false || $v === null || trim((string)$v) === '') return '';
    return trim((string)$v);
  }
  return '-1005848618342';
}

function studio_tg_escape($s) {
  return htmlspecialchars((string)$s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function studio_tg_cut($s, $max) {
  $s = trim((string)$s);
  if ($s === '') return '';
  if (function_exists('mb_strlen') && mb_strlen($s, 'UTF-8') > $max) {
    return rtrim(mb_substr($s, 0, $max - 1, 'UTF-8')) . '…';
  }
  return strlen($s) > $max ? rtrim(substr($s, 0, $max - 1)) . '…' : $s;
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
        CURLOPT_TIMEOUT => 4,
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

function studio_notify_lead($lead) {
  $lines = array('📩 <b>Новая заявка с сайта</b>');
  if (!empty($lead['offer'])) $lines[] = 'Оффер: <code>' . studio_tg_escape($lead['offer']) . '</code>';
  if (!empty($lead['name'])) $lines[] = 'Имя: ' . studio_tg_escape($lead['name']);
  if (!empty($lead['contact'])) $lines[] = 'Контакт: ' . studio_tg_escape($lead['contact']);
  if (!empty($lead['site'])) $lines[] = 'Сайт: ' . studio_tg_escape($lead['site']);
  if (!empty($lead['task'])) $lines[] = 'Задача: ' . studio_tg_escape(studio_tg_cut($lead['task'], 600));
  if (!empty($lead['page'])) $lines[] = 'Страница: https://nikalimp.ru' . studio_tg_escape($lead['page']);
  $lines[] = '<a href="https://cabinet.nikalimp.ru/#studio/leads">Открыть в Студии</a>';
  return studio_tg_notify(implode("\n", $lines));
}

function studio_notify_brief($d, $user = null) {
  $lines = array('📝 <b>Новый бриф на сайт</b>');
  if (!empty($d['type'])) $lines[] = 'Тип: ' . studio_tg_escape($d['type']);
  if (!empty($d['sphere'])) $lines[] = 'Сфера: ' . studio_tg_escape($d['sphere']);
  $name = !empty($d['name']) ? $d['name'] : ($user ? ($user['name'] ?: $user['tg_name']) : '');
  if ($name !== '') $lines[] = 'Имя: ' . studio_tg_escape($name);
  $contact = !empty($d['telegram']) ? '@' . ltrim($d['telegram'], '@') : ($user ? acc_contact($user) : '');
  if ($contact !== '') $lines[] = 'Контакт: ' . studio_tg_escape($contact);
  if (!empty($d['budget'])) $lines[] = 'Бюджет: ' . studio_tg_escape($d['budget']);
  if (!empty($d['term'])) $lines[] = 'Сроки: ' . studio_tg_escape($d['term']);
  if (!empty($d['current'])) $lines[] = 'Текущий сайт: ' . studio_tg_escape($d['current']);
  if (!empty($d['other'])) $lines[] = 'Комментарий: ' . studio_tg_escape(studio_tg_cut($d['other'], 400));
  $lines[] = '<a href="https://cabinet.nikalimp.ru/#studio/leads">Открыть в Студии</a>';
  return studio_tg_notify(implode("\n", $lines));
}

function studio_notify_booking($b) {
  $lines = array('📅 <b>Новая запись на консультацию</b>');
  $lines[] = 'Когда: <b>' . studio_tg_escape($b['date']) . ' в ' . studio_tg_escape($b['slot']) . ' МСК</b>';
  if (!empty($b['name'])) $lines[] = 'Имя: ' . studio_tg_escape($b['name']);
  if (!empty($b['telegram'])) $lines[] = 'Telegram: ' . studio_tg_escape($b['telegram']);
  if (!empty($b['email'])) $lines[] = 'Почта: ' . studio_tg_escape($b['email']);
  if (!empty($b['topic'])) $lines[] = 'Задача: ' . studio_tg_escape(studio_tg_cut($b['topic'], 400));
  if (!empty($b['meet'])) $lines[] = 'Meet: ' . studio_tg_escape($b['meet']);
  elseif (empty($b['invite'])) $lines[] = '⚠️ Событие в календаре не создалось — пришлите ссылку вручную.';
  return studio_tg_notify(implode("\n", $lines));
}

function studio_notify_order($user, $batch, $tasks) {
  $name = !empty($user['name']) ? $user['name'] : (!empty($user['tg_name']) ? $user['tg_name'] : 'Пользователь #' . $user['id']);
  $contact = function_exists('acc_contact') ? acc_contact($user) : '';
  $lines = array('🛒 <b>Новый заказ в кабинете</b> · <code>' . studio_tg_escape($batch) . '</code>');
  $lines[] = 'Клиент: ' . studio_tg_escape($name) . ($contact !== '' ? ' (' . studio_tg_escape($contact) . ')' : '');
  foreach (array_slice((array)$tasks, 0, 12) as $t) {
    $lines[] = '• ' . studio_tg_escape(studio_tg_cut($t, 200));
  }
  $lines[] = '<a href="https://cabinet.nikalimp.ru/#studio/leads">Открыть в Студии</a>';
  return studio_tg_notify(implode("\n", $lines));
}

function studio_notify_signup($user, $via = 'Telegram') {
  $name = !empty($user['name']) ? $user['name'] : (!empty($user['tg_name']) ? $user['tg_name'] : 'Без имени');
  $contact = function_exists('acc_contact') ? acc_contact($user) : (!empty($user['email']) ? $user['email'] : '');
  $lines = array('👤 <b>Новый клиент в кабинете</b> (' . studio_tg_escape($via) . ')');
  $lines[] = 'Имя: ' . studio_tg_escape($name);
  if ($contact !== '') $lines[] = 'Контакт: ' . studio_tg_escape($contact);
  $lines[] = '<a href="https://cabinet.nikalimp.ru/#studio/clients">Открыть клиентов</a>';
  return studio_tg_notify(implode("\n", $lines));
}

function studio_notify_call($call, $tasks = array(), $staffById = array()) {
  $title = trim((string)($call['title'] ?? 'Встреча'));
  $date = trim((string)($call['call_date'] ?? ''));
  $summary = trim((string)($call['summary'] ?? ''));
  if ($summary === '' && empty($tasks)) return array('ok' => false, 'skipped' => true);

  $lines = array('🎙 <b>Итоги встречи: ' . studio_tg_escape($title) . '</b>' . ($date !== '' ? ' (' . studio_tg_escape($date) . ')' : ''));
  if (!empty($call['participants'])) {
    $lines[] = 'Участники: ' . studio_tg_escape($call['participants']);
  }
  if ($summary !== '') {
    $lines[] = '';
    $lines[] = studio_tg_escape(studio_tg_cut($summary, 1800));
  }
  if (!empty($tasks)) {
    $lines[] = '';
    $lines[] = '<b>Задачи:</b>';
    foreach (array_slice($tasks, 0, 15) as $t) {
      $owner = '';
      if (!empty($t['owner_name'])) {
        $owner = $t['owner_name'];
      } elseif (!empty($t['owner_id']) && isset($staffById[(int)$t['owner_id']])) {
        $owner = $staffById[(int)$t['owner_id']]['name'];
      } elseif (!empty($t['owner_role'])) {
        $owner = $t['owner_role'] === 'manager' ? 'Алёна' : 'Ник';
      }
      $due = !empty($t['due']) ? ' до ' . $t['due'] : '';
      $lines[] = '• ' . ($owner !== '' ? '<b>' . studio_tg_escape($owner) . '</b>: ' : '')
        . studio_tg_escape(studio_tg_cut($t['title'] ?? '', 180))
        . ($due !== '' ? ' <i>(' . studio_tg_escape(trim($due)) . ')</i>' : '');
    }
  }
  $lines[] = '';
  $lines[] = '<a href="https://cabinet.nikalimp.ru/#studio/calls">Открыть записи звонков</a>';
  return studio_tg_notify(implode("\n", $lines));
}
