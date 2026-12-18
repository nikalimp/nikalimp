<?php
// Разбор SEO-источников снимка для отчётов кабинета: AI-выдача Google (generativeAi).
$tmp = sys_get_temp_dir() . '/reports-seo-test-' . bin2hex(random_bytes(8));
mkdir($tmp, 0700);
define('ACC_DIR', $tmp . '/account');
define('LEADS_DIR', $tmp . '/leads');
require __DIR__ . '/../public/api/account-lib.php';
require __DIR__ . '/../public/api/reports.php';

function expect($condition, $message) {
  if (!$condition) throw new RuntimeException($message);
}

$totals = array('clicks' => 900, 'impressions' => 330000, 'ctr' => 0.0027, 'position' => 9.1);
$snap = array('analytics' => array('sources' => array(
  $totals + array('source' => 'yandex'),
  $totals + array('source' => 'google', 'prev' => $totals, 'generativeAi' => array(
    'clicks' => 208, 'impressions' => 18968, 'ctr' => 0.01097, 'shareOfImpressions' => 0.0575,
    'prev' => array('clicks' => 136, 'impressions' => 12875, 'ctr' => 0.01056),
  )),
)));

$google = reports_extract_seo_source($snap, 'google');
expect($google['clicks'] === 900, 'Клики Google читаются как раньше');
$g = $google['generativeAi'];
expect($g['clicks'] === 208 && $g['impressions'] === 18968, 'Клики и показы AI-выдачи');
expect($g['shareOfImpressions'] === 0.0575 && $g['ctr'] === 0.011, 'Доля показов и CTR AI-выдачи');
expect($g['prevClicks'] === 136 && $g['prevImpressions'] === 12875 && $g['prevCtr'] === 0.0106, 'Прошлый период AI-выдачи');
expect(reports_extract_seo_source($snap, 'yandex')['generativeAi'] === null, 'У Яндекса AI-выдачи Google нет');

// Старый снимок без поля, null и битые значения не ломают отчёт
foreach (array(null, 'x', array(), array('clicks' => 'a', 'impressions' => 1)) as $bad) {
  $old = array('analytics' => array('sources' => array($totals + array('source' => 'google', 'generativeAi' => $bad))));
  $r = reports_extract_seo_source($old, 'google');
  expect($r['clicks'] === 900 && $r['generativeAi'] === null, 'Битое generativeAi даёт null: ' . json_encode($bad));
}
$legacy = reports_extract_seo_source(array('analytics' => array('sources' => array($totals + array('source' => 'google')))), 'google');
expect($legacy['generativeAi'] === null, 'Снимок без поля даёт null');

// Без прошлого периода и без доли
$noPrev = reports_extract_generative_ai(array('generativeAi' => array('clicks' => 3, 'impressions' => 120, 'prev' => null)));
expect($noPrev['prevClicks'] === null && $noPrev['prevCtr'] === null && $noPrev['shareOfImpressions'] === null && $noPrev['ctr'] === 0.025, 'Без прошлого периода');

rmdir($tmp);
echo "reports-seo: ok\n";
