<?php
// Источник заявки (№50, 26.12.2026): UTM, referrer и посадочная из leads.jsonl, если сайт их прислал.
// Нет ни одного поля источника — «Источник неизвестен» («нет данных»), а не прямой заход.
if (basename(isset($_SERVER['SCRIPT_FILENAME']) ? $_SERVER['SCRIPT_FILENAME'] : '') === basename(__FILE__)) { http_response_code(404); exit; }

// --- Источник заявки (№50) ----------------------------------------------------------------------------------

const STUDIO_UTM_KEYS = array('utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term');

/** Хост из адреса или строки без протокола: без www и пути, нижний регистр. '' — нет хоста. */
function studio_host_of($s) {
  $s = strtolower(trim((string)$s));
  if ($s === '') return '';
  if (!preg_match('~^[a-z][a-z0-9+.-]*://~', $s)) $s = 'https://' . $s;
  $h = parse_url($s, PHP_URL_HOST);
  return is_string($h) ? preg_replace('~^www\.~', '', $h) : '';
}

function studio_host_in($host, $list) {
  foreach ($list as $d) if ($host === $d || substr($host, -strlen($d) - 1) === '.' . $d) return true;
  return false;
}

/** Нейросети: хосты referrer и значения utm_source (ChatGPT сам ставит utm_source=chatgpt.com). */
function studio_ai_hosts() {
  return array('chatgpt.com', 'chat.openai.com', 'openai.com', 'perplexity.ai', 'gemini.google.com', 'bard.google.com',
    'copilot.microsoft.com', 'claude.ai', 'deepseek.com', 'giga.chat', 'gigachat.ru', 'alice.yandex.ru', 'you.com',
    'poe.com', 'phind.com', 'chat.mistral.ai', 'grok.com', 'kimi.com', 'kimi.moonshot.cn', 'chat.qwen.ai', 'meta.ai');
}

/**
 * Канал по UTM и referrer: [kind, label]. kind: ai, ads, search, social, email, referral, direct, unknown.
 * $known = false — сайт не прислал ни одного поля источника: это «нет данных», а не прямой заход.
 */
function studio_channel($utm, $referrer, $known) {
  $src = strtolower(trim((string)($utm['utm_source'] ?? '')));
  $med = strtolower(trim((string)($utm['utm_medium'] ?? '')));
  $ref = studio_host_of($referrer);
  $srcHost = studio_host_of($src);
  if (studio_host_in($srcHost, studio_ai_hosts()) || studio_host_in($ref, studio_ai_hosts())
    || preg_match('/^(chatgpt|openai|perplexity|gemini|copilot|claude|deepseek|gigachat|alice|yandexgpt|grok|qwen|kimi)\b/', $src)) {
    return array('ai', 'Нейросеть: ' . ($src !== '' ? $src : $ref));
  }
  if (preg_match('/^(cpc|ppc|cpm|cpa|paid|banner|display|retargeting)$/', $med)) return array('ads', 'Реклама: ' . ($src !== '' ? $src : 'без источника'));
  if ($med === 'email' || $med === 'newsletter') return array('email', 'Рассылка: ' . ($src !== '' ? $src : 'без источника'));
  $social = array('t.me', 'telegram.org', 'vk.com', 'vk.ru', 'ok.ru', 'dzen.ru', 'youtube.com', 'instagram.com', 'facebook.com',
    'x.com', 'twitter.com', 'habr.com', 'vc.ru', 'linkedin.com', 'pinterest.com', 'tiktok.com', 'max.ru');
  if ($med === 'social' || $med === 'influencer' || studio_host_in($ref, $social)
    || preg_match('/^(telegram|tg|vk|ok|dzen|youtube|instagram|facebook|habr|vc|linkedin|tiktok|max)\b/', $src)) {
    return array('social', 'Соцсети: ' . ($src !== '' ? $src : $ref));
  }
  if ($src !== '') return array('referral', 'Метка: ' . $src);
  if ($ref !== '' && preg_match('~(^|\.)(yandex|ya|google|bing|duckduckgo|rambler)\.[a-z.]+$|^go\.mail\.ru$~', $ref)) return array('search', 'Поиск: ' . $ref);
  if ($ref !== '' && !studio_host_in($ref, array('nikalimp.ru'))) return array('referral', 'Переход с ' . $ref);
  if ($known) return array('direct', 'Прямой заход');
  return array('unknown', 'Источник неизвестен');
}

/** Источник из строки leads.jsonl: поля utm_* (или объект utm), referrer, landing. */
function studio_lead_source($r) {
  $raw = isset($r['utm']) && is_array($r['utm']) ? $r['utm'] + $r : $r;
  $known = false;
  $utm = array();
  foreach (STUDIO_UTM_KEYS as $k) {
    $v = isset($raw[$k]) && is_scalar($raw[$k]) ? mb_substr(trim((string)$raw[$k]), 0, 200, 'UTF-8') : null;
    if (array_key_exists($k, $raw)) $known = true;
    $utm[$k] = $v === '' ? null : $v;
  }
  $referrer = isset($r['referrer']) && is_string($r['referrer']) ? mb_substr(trim($r['referrer']), 0, 300, 'UTF-8') : null;
  $landing = isset($r['landing']) && is_string($r['landing']) ? mb_substr(trim($r['landing']), 0, 300, 'UTF-8') : null;
  if (array_key_exists('referrer', $r) || array_key_exists('landing', $r)) $known = true;
  list($kind, $label) = studio_channel($utm, $referrer, $known);
  return array(
    'utm' => $utm,
    'referrer' => $referrer === '' ? null : $referrer,
    'landing' => $landing === '' ? null : $landing,
    'channel' => $kind,
    'channel_label' => $label,
    'known' => $known,
  );
}

function studio_has_table($db, $name) {
  $st = $db->prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?");
  $st->execute(array($name));
  return (bool)$st->fetchColumn();
}

