<?php
// Отчёты клиентского кабинета /cabinet/ (проектные и сводный мастер-отчёт).
// Хранение вне папки сайта (rsync --delete не трогает):
//   /var/www/u3672757/data/account/reports/projects/<host>.json
//   /var/www/u3672757/data/account/reports/master.json
if (basename(isset($_SERVER['SCRIPT_FILENAME']) ? $_SERVER['SCRIPT_FILENAME'] : '') === basename(__FILE__)) {
  http_response_code(404);
  exit;
}

define('REPORTS_DIR', ACC_DIR . '/reports');
define('REPORTS_MAX_ITEMS', 52);

/**
 * Мастер-отчёт видит только админ: роль admin из файла ролей Студии (admin-lib.php) или tg_id из admin_tg_ids в config.php.
 * Username не проверяем (17.12.2026): его можно сменить, и его может занять другой человек.
 */
function reports_is_master_admin($u, $cfg) {
  if (!$u) return false;
  if (function_exists('studio_role') && studio_role($u) === 'admin') return true;
  $adminIds = isset($cfg['admin_tg_ids']) && is_array($cfg['admin_tg_ids']) ? $cfg['admin_tg_ids'] : array();
  $tgId = (string)acc_v($u['tg_id'], '');
  return $tgId !== '' && in_array($tgId, array_map('strval', $adminIds), true);
}

function reports_clean_host($host) {
  $h = strtolower(trim((string)$host));
  $h = preg_replace('~^https?://~i', '', $h);
  $h = preg_replace('~/.*$~', '', $h);
  $h = preg_replace('/^www\./i', '', $h);
  if ($h === '' || !preg_match('/^[a-z0-9.-]+$/', $h) || strpos($h, '..') !== false) return '';
  return $h;
}

function reports_read_json_list($file) {
  if (!is_file($file)) return array();
  $raw = @file_get_contents($file);
  if ($raw === false || $raw === '') return array();
  $data = json_decode($raw, true);
  return is_array($data) ? array_values($data) : array();
}

function reports_save_json_list($file, $items) {
  $dir = dirname($file);
  if (!is_dir($dir)) @mkdir($dir, 0700, true);
  $trimmed = array_slice(array_values($items), 0, REPORTS_MAX_ITEMS);
  $tmp = $file . '.tmp.' . bin2hex(random_bytes(4));
  $ok = @file_put_contents($tmp, json_encode($trimmed, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX);
  if ($ok === false) return false;
  @chmod($tmp, 0600);
  return @rename($tmp, $file);
}

function reports_upsert_item($items, $newItem) {
  $id = (string)acc_v($newItem['id'], '');
  $out = array($newItem);
  foreach ($items as $it) {
    if (!is_array($it)) continue;
    if ($id !== '' && (string)acc_v($it['id'], '') === $id) continue;
    $out[] = $it;
  }
  usort($out, function ($a, $b) {
    $da = (string)acc_v($a['createdAt'], acc_v($a['date'], ''));
    $db = (string)acc_v($b['createdAt'], acc_v($b['date'], ''));
    return strcmp($db, $da);
  });
  return array_slice($out, 0, REPORTS_MAX_ITEMS);
}

function reports_list_project($host) {
  $h = reports_clean_host($host);
  if ($h === '') return array();
  return reports_read_json_list(REPORTS_DIR . '/projects/' . $h . '.json');
}

function reports_list_master() {
  return reports_read_json_list(REPORTS_DIR . '/master.json');
}

function reports_robots_allows($robotsTxt, $agent) {
  if (!is_string($robotsTxt) || trim($robotsTxt) === '') return true;
  $lines = preg_split('/\r?\n/', $robotsTxt);
  $target = strtolower($agent);
  $section = '';
  $specificDisallowAll = null;
  $wildcardDisallowAll = false;
  foreach ($lines as $raw) {
    $line = trim(preg_replace('/#.*$/', '', $raw));
    if ($line === '' || strpos($line, ':') === false) continue;
    list($k, $v) = array_map('trim', explode(':', $line, 2));
    $kl = strtolower($k);
    if ($kl === 'user-agent') {
      $section = strtolower($v);
    } elseif ($kl === 'disallow') {
      if ($v === '/' || $v === '/*') {
        if ($section === $target) $specificDisallowAll = true;
        elseif ($section === '*') $wildcardDisallowAll = true;
      } elseif ($v === '' && $section === $target) {
        $specificDisallowAll = false;
      }
    } elseif ($kl === 'allow' && $v === '/' && $section === $target) {
      $specificDisallowAll = false;
    }
  }
  if ($specificDisallowAll !== null) return !$specificDisallowAll;
  return !$wildcardDisallowAll;
}

function reports_live_health($host) {
  $h = reports_clean_host($host);
  $botsList = array('OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'PerplexityBot', 'YandexBot');
  $checkedAt = date('c');
  if ($h === '' || !function_exists('curl_multi_init')) {
    return array(
      'checkedAt' => $checkedAt,
      'homeStatus' => 0,
      'robotsStatus' => 0,
      'bots' => array(),
    );
  }

  $mh = curl_multi_init();
  $handles = array();

  $addReq = function ($key, $url, $ua, $headOnly = false) use ($mh, &$handles) {
    $ch = curl_init($url);
    curl_setopt_array($ch, array(
      CURLOPT_RETURNTRANSFER => true,
      CURLOPT_FOLLOWLOCATION => true,
      CURLOPT_MAXREDIRS => 4,
      CURLOPT_CONNECTTIMEOUT => 5,
      CURLOPT_TIMEOUT => 8,
      CURLOPT_USERAGENT => $ua,
      CURLOPT_SSL_VERIFYPEER => true,
      CURLOPT_NOBODY => $headOnly,
    ));
    curl_multi_add_handle($mh, $ch);
    $handles[$key] = $ch;
  };

  $baseUrl = 'https://' . $h . '/';
  $addReq('home', $baseUrl, 'Mozilla/5.0 (compatible; NikAlimpReport/1.0)', true);
  $addReq('robots', 'https://' . $h . '/robots.txt', 'Mozilla/5.0 (compatible; NikAlimpReport/1.0)', false);
  foreach ($botsList as $bot) {
    $addReq('bot:' . $bot, $baseUrl, $bot, true);
  }

  $running = null;
  do {
    $mrc = curl_multi_exec($mh, $running);
    if ($running > 0) curl_multi_select($mh, 0.2);
  } while ($running > 0 && $mrc === CURLM_OK);

  $homeStatus = (int)curl_getinfo($handles['home'], CURLINFO_HTTP_CODE);
  $robotsStatus = (int)curl_getinfo($handles['robots'], CURLINFO_HTTP_CODE);
  $robotsBody = $robotsStatus >= 200 && $robotsStatus < 300 ? (string)curl_multi_getcontent($handles['robots']) : '';

  $bots = array();
  foreach ($botsList as $bot) {
    $code = (int)curl_getinfo($handles['bot:' . $bot], CURLINFO_HTTP_CODE);
    $bots[] = array(
      'agent' => $bot,
      'status' => $code,
      'allowed' => $code >= 200 && $code < 400 && reports_robots_allows($robotsBody, $bot),
    );
  }

  foreach ($handles as $ch) {
    curl_multi_remove_handle($mh, $ch);
    curl_close($ch);
  }
  curl_multi_close($mh);

  return array(
    'checkedAt' => $checkedAt,
    'homeStatus' => $homeStatus,
    'robotsStatus' => $robotsStatus,
    'bots' => $bots,
  );
}

function reports_load_snapshot($userId, $project) {
  $pid = (int)$project['id'];
  $fp = ACC_DIR . '/snapshots/' . (int)$userId . '-' . $pid . '.json';
  if (is_file($fp)) {
    $s = json_decode((string)@file_get_contents($fp), true);
    if (is_array($s)) return $s;
  }
  $f = ACC_DIR . '/snapshots/' . (int)$userId . '.json';
  if (is_file($f)) {
    $cand = json_decode((string)@file_get_contents($f), true);
    if (is_array($cand) && reports_clean_host(acc_v($cand['site'], '')) === $project['host']) return $cand;
  }
  // Поиск любого снимка по этому домену (для мастер-отчёта админа)
  $files = @glob(ACC_DIR . '/snapshots/*.json');
  if (is_array($files)) {
    foreach ($files as $file) {
      $cand = json_decode((string)@file_get_contents($file), true);
      if (is_array($cand) && reports_clean_host(acc_v($cand['site'], '')) === $project['host']) return $cand;
    }
  }
  return null;
}

/**
 * AI-выдача Google (AI Overviews и AI Mode) из снимка NikitOS: поле generativeAi у источника google.
 * Старые снимки без поля и битые значения дают null — отчёт строится без блока.
 */
function reports_extract_generative_ai($s) {
  $g = is_array(acc_v($s['generativeAi'])) ? $s['generativeAi'] : null;
  if (!$g || !is_numeric(acc_v($g['clicks'])) || !is_numeric(acc_v($g['impressions']))) return null;
  $prev = is_array(acc_v($g['prev'])) && is_numeric(acc_v($g['prev']['clicks'])) && is_numeric(acc_v($g['prev']['impressions']))
    ? $g['prev'] : null;
  $impressions = max(0, (int)$g['impressions']);
  $clicks = max(0, (int)$g['clicks']);
  $prevImpressions = $prev ? max(0, (int)$prev['impressions']) : null;
  $prevClicks = $prev ? max(0, (int)$prev['clicks']) : null;
  return array(
    'clicks' => $clicks,
    'impressions' => $impressions,
    'ctr' => is_numeric(acc_v($g['ctr'])) ? round((float)$g['ctr'], 4) : ($impressions > 0 ? round($clicks / $impressions, 4) : 0),
    'shareOfImpressions' => is_numeric(acc_v($g['shareOfImpressions'])) ? round(max(0, min(1, (float)$g['shareOfImpressions'])), 4) : null,
    'prevClicks' => $prevClicks,
    'prevImpressions' => $prevImpressions,
    'prevCtr' => $prev ? (is_numeric(acc_v($prev['ctr'])) ? round((float)$prev['ctr'], 4) : ($prevImpressions > 0 ? round($prevClicks / $prevImpressions, 4) : 0)) : null,
  );
}

function reports_extract_seo_source($snap, $sourceName) {
  $sources = is_array(acc_v($snap['analytics']['sources'])) ? $snap['analytics']['sources'] : array();
  foreach ($sources as $s) {
    if (!is_array($s)) continue;
    if (strtolower((string)acc_v($s['source'], '')) !== $sourceName) continue;
    $prev = is_array(acc_v($s['prev'])) ? $s['prev'] : null;
    return array(
      'periodLabel' => '28 дней',
      'prevPeriodLabel' => 'предыдущие 28 дней',
      'clicks' => (int)acc_v($s['clicks'], 0),
      'prevClicks' => $prev ? (int)acc_v($prev['clicks'], 0) : null,
      'impressions' => (int)acc_v($s['impressions'], 0),
      'prevImpressions' => $prev ? (int)acc_v($prev['impressions'], 0) : null,
      'position' => isset($s['position']) ? round((float)$s['position'], 1) : null,
      'prevPosition' => $prev && isset($prev['position']) ? round((float)$prev['position'], 1) : null,
      'ctr' => isset($s['ctr']) ? round((float)$s['ctr'], 4) : null,
      'generativeAi' => $sourceName === 'google' ? reports_extract_generative_ai($s) : null,
    );
  }
  return null;
}

function reports_generate_project($u, $project) {
  $host = reports_clean_host($project['host']);
  if ($host === '') return null;
  $snap = reports_load_snapshot($u['id'], $project);
  $health = reports_live_health($host);

  // Сохраняем PageSpeed и статус формы из последнего полного отчёта, если они были
  $existing = reports_list_project($host);
  foreach ($existing as $prev) {
    if (acc_v($prev['source'], '') === 'weekly' || acc_v($prev['source'], '') === 'monthly') {
      if (isset($prev['health']['formStatus']) && !isset($health['formStatus'])) {
        $health['formStatus'] = $prev['health']['formStatus'];
      }
      if (isset($prev['health']['pagespeedMobile']) && !isset($health['pagespeedMobile'])) {
        $health['pagespeedMobile'] = $prev['health']['pagespeedMobile'];
        $health['pagespeedUrl'] = acc_v($prev['health']['pagespeedUrl'], null);
      }
      break;
    }
  }

  $google = $snap ? reports_extract_seo_source($snap, 'google') : null;
  $yandex = $snap ? reports_extract_seo_source($snap, 'yandex') : null;
  $bing = $snap ? reports_extract_seo_source($snap, 'bing') : null;

  $blog = is_array(acc_v($snap['blog'])) ? $snap['blog'] : array();
  $weekCutoff = date('Y-m-d', time() - 7 * 86400);
  $prevWeekCutoff = date('Y-m-d', time() - 14 * 86400);
  $pubItems = array();
  $pubCur = 0;
  $pubPrev = 0;
  foreach ($blog as $b) {
    if (!is_array($b) || acc_v($b['status'], '') !== 'published') continue;
    $d = substr((string)acc_v($b['date'], ''), 0, 10);
    if ($d >= $weekCutoff) {
      $pubCur++;
      $pubItems[] = array(
        'date' => $d,
        'title' => (string)acc_v($b['title'], 'Без названия'),
        'url' => acc_v($b['url'], null),
        'clicks' => isset($b['clicks']) ? (int)$b['clicks'] : null,
        'impressions' => isset($b['impressions']) ? (int)$b['impressions'] : null,
      );
    } elseif ($d >= $prevWeekCutoff) {
      $pubPrev++;
    }
  }

  $signals = array();
  if ($health['homeStatus'] !== 200) {
    $signals[] = 'Главная страница вернула HTTP ' . ($health['homeStatus'] ?: 'ошибка соединения') . '.';
  }
  if ($health['robotsStatus'] !== 200) {
    $signals[] = 'Файл robots.txt вернул HTTP ' . ($health['robotsStatus'] ?: 'ошибка') . '.';
  }
  $blockedBots = array();
  foreach ($health['bots'] as $bot) {
    if (empty($bot['allowed'])) $blockedBots[] = $bot['agent'];
  }
  if (!empty($blockedBots)) {
    $signals[] = 'Ограничен доступ для ботов: ' . implode(', ', $blockedBots) . '.';
  }
  if ($google && $google['prevClicks'] !== null && $google['prevClicks'] > 10 && $google['clicks'] < $google['prevClicks'] * 0.8) {
    $signals[] = 'Клики из Google снизились с ' . $google['prevClicks'] . ' до ' . $google['clicks'] . ' за 28 дней.';
  }

  $summary = array();
  $summary[] = $health['homeStatus'] === 200
    ? 'Сайт доступен (HTTP 200), проверка ' . count($health['bots']) . ' поисковых и ИИ-ботов выполнена.'
    : 'Обнаружена проблема доступности сайта (HTTP ' . $health['homeStatus'] . ').';
  if ($google || $yandex || $bing) {
    $parts = array();
    if ($google) $parts[] = 'Google: ' . $google['clicks'] . ' кликов';
    if ($yandex) $parts[] = 'Яндекс: ' . $yandex['clicks'] . ' кликов';
    if ($bing) $parts[] = 'Bing: ' . $bing['clicks'] . ' кликов';
    $summary[] = 'Поисковый трафик по последнему снимку за 28 дней — ' . implode(', ', $parts) . '.';
    $genAi = $google ? $google['generativeAi'] : null;
    if ($genAi) {
      $line = 'Выдача ИИ Google: клики — ' . $genAi['clicks'];
      if ($genAi['shareOfImpressions'] !== null) {
        $line .= ', доля показов — ' . str_replace('.', ',', (string)round($genAi['shareOfImpressions'] * 100, 1)) . '%';
      }
      if ($genAi['prevClicks'] !== null) $line .= ', прошлый период — ' . $genAi['prevClicks'];
      $summary[] = $line . '.';
    }
  } else {
    $summary[] = 'Снимок поисковой аналитики пока не подключён к этому проекту.';
  }
  if ($pubCur > 0) {
    $summary[] = 'За последние 7 дней опубликовано статей: ' . $pubCur . '.';
  }

  $today = date('Y-m-d');
  $period = date('d.m', time() - 6 * 86400) . '–' . date('d.m.Y');
  $projectName = trim((string)acc_v($project['name'], '')) ?: $host;

  $report = array(
    'id' => $today . '-live-' . time(),
    'date' => $today,
    'createdAt' => date('c'),
    'period' => $period,
    'source' => 'live',
    'host' => $host,
    'projectName' => $projectName,
    'summary' => $summary,
    'signals' => $signals,
    'health' => $health,
    'seo' => array(
      'google' => $google,
      'yandex' => $yandex,
      'bing' => $bing,
    ),
    'leads' => null,
    'publications' => array(
      'count' => $pubCur,
      'prevCount' => $pubPrev,
      'items' => array_slice($pubItems, 0, 15),
    ),
  );

  $updated = reports_upsert_item($existing, $report);
  reports_save_json_list(REPORTS_DIR . '/projects/' . $host . '.json', $updated);
  return $report;
}

function reports_generate_master($db, $u) {
  // Берём все известные домены из сохранённых проектных отчётов + проекты админа
  $hosts = array();
  $projectNames = array();
  foreach (user_projects($db, $u) as $pr) {
    $h = reports_clean_host($pr['host']);
    if ($h !== '') {
      $hosts[$h] = $pr;
      if (!empty($pr['name'])) $projectNames[$h] = $pr['name'];
    }
  }
  $files = @glob(REPORTS_DIR . '/projects/*.json');
  if (is_array($files)) {
    foreach ($files as $file) {
      $list = reports_read_json_list($file);
      if (empty($list[0]['host'])) continue;
      $h = reports_clean_host($list[0]['host']);
      if ($h === '') continue;
      if (!isset($hosts[$h])) {
        $hosts[$h] = array('id' => 0, 'host' => $h, 'name' => acc_v($list[0]['projectName'], $h));
      }
      if (!empty($list[0]['projectName'])) $projectNames[$h] = $list[0]['projectName'];
    }
  }

  $rows = array();
  $signals = array();
  $okCount = 0;
  foreach ($hosts as $h => $pr) {
    $health = reports_live_health($h);
    $snap = reports_load_snapshot($u['id'], $pr);
    $prevReports = reports_list_project($h);
    $latest = !empty($prevReports[0]) ? $prevReports[0] : null;

    $google = $snap ? reports_extract_seo_source($snap, 'google') : null;
    $yandex = $snap ? reports_extract_seo_source($snap, 'yandex') : null;

    $botsOk = true;
    foreach ($health['bots'] as $b) {
      if (empty($b['allowed'])) { $botsOk = false; break; }
    }
    if ($health['homeStatus'] === 200) $okCount++;
    else $signals[] = ($projectNames[$h] ?? $h) . ': главная вернула HTTP ' . $health['homeStatus'] . '.';
    if (!$botsOk) $signals[] = ($projectNames[$h] ?? $h) . ': есть ограничения для поисковых или ИИ-ботов.';

    $ps = isset($latest['health']['pagespeedMobile']) ? $latest['health']['pagespeedMobile'] : null;
    if ($ps !== null && $ps < 90) {
      $signals[] = ($projectNames[$h] ?? $h) . ': PageSpeed mobile ' . $ps . ' (ниже 90).';
    }

    $rows[] = array(
      'projectName' => $projectNames[$h] ?? $h,
      'host' => $h,
      'homeStatus' => $health['homeStatus'],
      'robotsOk' => $health['robotsStatus'] === 200,
      'botsOk' => $botsOk,
      'formStatus' => acc_v($latest['health']['formStatus'], 'Не проверялась'),
      'pagespeedMobile' => $ps,
      'pagespeedUrl' => acc_v($latest['health']['pagespeedUrl'], null),
      'publications' => isset($latest['publications']['count'])
        ? array('cur' => (int)$latest['publications']['count'], 'prev' => acc_v($latest['publications']['prevCount'], null))
        : null,
      'googleClicks' => $google ? array('cur' => $google['clicks'], 'prev' => $google['prevClicks']) : null,
      'yandexClicks' => $yandex ? array('cur' => $yandex['clicks'], 'prev' => $yandex['prevClicks']) : null,
      'leads' => isset($latest['leads']['count'])
        ? array('cur' => (int)$latest['leads']['count'], 'prev' => acc_v($latest['leads']['prevCount'], null), 'label' => acc_v($latest['leads']['label'], ''))
        : null,
    );
  }

  usort($rows, function ($a, $b) { return strcasecmp($a['projectName'], $b['projectName']); });

  $today = date('Y-m-d');
  $master = array(
    'id' => $today . '-live-' . time(),
    'date' => $today,
    'createdAt' => date('c'),
    'period' => date('d.m', time() - 6 * 86400) . '–' . date('d.m.Y'),
    'source' => 'live',
    'signals' => $signals,
    'healthSummary' => 'Проверено проектов: ' . count($rows) . '. Доступны (HTTP 200): ' . $okCount . ' из ' . count($rows) . '. Поисковые цифры взяты из последних снимков (28 дней к предыдущим 28 дням).',
    'rows' => $rows,
    'summary28dLabel' => 'По данным последних снимков (28 дней к предыдущим 28 дням)',
    'passportDiffs' => array(),
  );

  $existing = reports_list_master();
  $updated = reports_upsert_item($existing, $master);
  reports_save_json_list(REPORTS_DIR . '/master.json', $updated);
  return $master;
}
