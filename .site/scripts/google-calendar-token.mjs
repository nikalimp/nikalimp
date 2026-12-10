#!/usr/bin/env node
// Получает refresh token Google Календаря для записи на консультацию (public/api/booking.php).
// Запуск: GOOGLE_CLIENT_ID=… GOOGLE_CLIENT_SECRET=… node scripts/google-calendar-token.mjs
// Клиент OAuth — тип «Desktop app» в Google Cloud Console; Calendar API включён;
// экран согласия — в статусе «In production», иначе токен перестанет работать через 7 дней.
// Скрипт печатает блок для config.php на хостинге. Токен не сохраняется и в git не попадает.
import http from "node:http";
import { exec } from "node:child_process";

const id = process.env.GOOGLE_CLIENT_ID;
const secret = process.env.GOOGLE_CLIENT_SECRET;
if (!id || !secret) {
  console.error("Нужны переменные GOOGLE_CLIENT_ID и GOOGLE_CLIENT_SECRET.");
  process.exit(1);
}

const scopes = [
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.freebusy",
];

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  const code = url.searchParams.get("code");
  if (!code) {
    res.end("Нет кода авторизации.");
    return;
  }
  const redirect = `http://127.0.0.1:${server.address().port}`;
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: id, client_secret: secret, redirect_uri: redirect, grant_type: "authorization_code" }),
  });
  const d = await r.json();
  res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
  if (!d.refresh_token) {
    res.end("Google не вернул refresh token. Подробности — в терминале.");
    console.error("Ошибка:", d);
  } else {
    res.end("Готово. Вернитесь в терминал.");
    console.log("\nВставьте в /var/www/u3672757/data/account/config.php:\n");
    console.log(`  'google' => array(\n    'client_id' => '${id}',\n    'client_secret' => '${secret}',\n    'refresh_token' => '${d.refresh_token}',\n    'calendar_id' => 'primary',\n  ),\n`);
  }
  server.close();
});

server.listen(0, "127.0.0.1", () => {
  const redirect = `http://127.0.0.1:${server.address().port}`;
  const auth = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  auth.search = new URLSearchParams({
    client_id: id, redirect_uri: redirect, response_type: "code",
    scope: scopes.join(" "), access_type: "offline", prompt: "consent",
  }).toString();
  console.log("Откройте ссылку и разрешите доступ к календарю:\n" + auth);
  exec(`open "${auth}"`);
});
