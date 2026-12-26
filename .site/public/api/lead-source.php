<?php
function lead_source($input) {
  $out = array();
  foreach (array('utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'referrer', 'landing') as $key) {
    $value = isset($input[$key]) && is_string($input[$key]) ? $input[$key] : '';
    $value = trim(preg_replace('/[[:cntrl:]]/u', '', strip_tags($value)));
    if ($key === 'referrer') {
      $host = strtolower(rtrim($value, '.'));
      $value = preg_match('/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/D', $host)
        && !preg_match('/(^|\.)nikalimp\.ru$/D', $host) ? $host : '';
    } elseif ($key === 'landing') {
      $path = substr($value, 0, strcspn($value, '?#'));
      $value = substr($path, 0, 1) === '/' && substr($path, 0, 2) !== '//' && strpos($path, chr(92)) === false ? $path : '';
    }
    $max = substr($key, 0, 4) === 'utm_' ? 200 : 300;
    $out[$key] = preg_match('/^.{0,' . $max . '}/us', $value, $match) ? $match[0] : '';
  }
  return $out;
}
