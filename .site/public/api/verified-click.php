<?php
require_once __DIR__ . '/verified-events.php';
header('Cache-Control: no-store');
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST'
    || !in_array($_SERVER['HTTP_ORIGIN'] ?? '', ['https://nikalimp.ru', 'https://www.nikalimp.ru'], true)
    || ($_COOKIE['nk_analytics'] ?? '') !== 'yes') {
  http_response_code(403);
  exit;
}
$in = json_decode(file_get_contents('php://input', false, null, 0, 513), true);
if (!is_array($in) || ($in['consent'] ?? null) !== true
    || !is_string($in['id'] ?? null) || !preg_match('/^[a-f0-9]{32}$/D', $in['id'])
    || !in_array($in['goal'] ?? '', ['booking_open','booking_external_click','click_telegram','click_phone','click_email'], true)
    || count($in) !== 3) {
  http_response_code(400);
  exit;
}
ve_record('click', $in['id'], $in['goal']);
http_response_code(204);
