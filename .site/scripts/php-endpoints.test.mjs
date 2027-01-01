import test, { after } from "node:test";
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Каждый файл API загружается целиком: php -l не видит повторного подключения одного файла,
// а на сервере это код 500 на любой запрос. Фатальная ошибка PHP — ненулевой код выхода.
// Копия во временной папке: API создаёт папку account/ на три уровня выше себя.
const root = mkdtempSync(join(tmpdir(), "nikalimp-api-"));
const api = join(root, "data", "www", "site", "api");
cpSync(fileURLToPath(new URL("../public/api/", import.meta.url)), api, { recursive: true });
after(() => rmSync(root, { recursive: true, force: true }));

for (const file of readdirSync(api).filter(name => name.endsWith(".php"))) {
  test(`${file} загружается без фатальной ошибки`, () => {
    execFileSync("php", ["-r", '$_SERVER["REQUEST_METHOD"] = "GET"; include $argv[1];', file], { cwd: api, stdio: "pipe" });
  });
}

import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync } from "node:fs";

test("Серверные события, повторы и полные сутки МСК", async () => {
  const cli = (...args) => execFileSync("php", ["verified-events-export.php", ...args], { cwd: api, encoding: "utf8" }).trim();
  const report = (...args) => JSON.parse(cli(...args));
  const dir = join(root, "data/nikalimp-verified");
  const sql = stmt => execFileSync("php", ["-r", 'require "verified-events.php"; ve_db()->exec($argv[1]);', stmt], { cwd: api });
  assert.throws(() => cli("--first-day"));
  assert.deepEqual(report("2020-01-01", "2020-01-02").daily, {});
  assert.equal(existsSync(dir), false);
  const first = cli("--init");
  assert.equal(first, cli("--first-day"));
  assert.equal(first, cli("--init"));
  assert.equal(report("2020-01-01", first).complete, false);

  // Только копии API. Никаких сетевых вызовов, почты или настоящих конфигов.
  writeFileSync(join(api, "studio-notify.php"), "<?php function studio_notify_lead($x){} function studio_notify_booking($x){}");
  for (const file of ["lead.php", "booking.php", "verified-click.php"]) {
    const path = join(api, file);
    writeFileSync(path, readFileSync(path, "utf8").replaceAll("php://input", "php://stdin").replace("@mail(", "fake_mail("));
  }
  const request = async (file, input, consent = false, form = false, mail = true) => {
    const code = `function fake_mail(...$args){ return (bool)$GLOBALS["argv"][5]; }
      $_SERVER["REQUEST_METHOD"]="POST";
      $_SERVER["REMOTE_ADDR"]=$argv[2];
      $_SERVER["HTTP_ORIGIN"]="https://nikalimp.ru";
      if ($argv[3]) $_COOKIE["nk_analytics"]="yes";
      if ($argv[4]) $_POST=json_decode(stream_get_contents(STDIN),true);
      else $_SERVER["CONTENT_TYPE"]="application/json";
      $_GET["a"]="book";
      register_shutdown_function(function(){echo "\\n",http_response_code();});
      require $argv[1];`;
    const task = promisify(execFile)("php", ["-d", "disable_functions=mail,curl_init", "-r", code, file+".php",
      String(Math.random()), +consent+"", +form+"", +mail+""], { cwd: api });
    task.child.stdin.end(JSON.stringify(input));
    const [body,status] = (await task).stdout.split("\n");
    return { ...JSON.parse(body || "{}"), status: Number(status) };
  };
  const lead = { name: "Пётр", contact: "@private", consent: "yes", offer: "seo" };
  const submits = await Promise.all(Array.from({ length: 5 }, () => request("lead", lead)));
  assert.equal(submits.filter(r => r.confirmed).length, 1);
  assert.ok(submits.every(r => r.ok));
  assert.equal((await request("lead", { ...lead, consent: false })).status, 400);
  for (const extra of [{ test: true }, { company: "bot" }, { name: "Тест" }, { repeat: true }, { offer: "backlog-idea", task: "идея" }]) {
    const response = await request("lead", { ...lead, ...extra });
    assert.ok(response.ok && !response.confirmed);
  }
  assert.equal((await request("lead", { ...lead, task: "без JS" }, false, true)).status, 303);
  const click = { consent: true, goal: "booking_open", id: "a".repeat(32) };
  assert.equal((await request("verified-click", click)).status, 403);
  assert.equal((await request("verified-click", { ...click, consent: false }, true)).status, 400);
  assert.equal((await request("verified-click", { ...click, goal: "booking_confirmed" }, true)).status, 400);
  await Promise.all([1,2,3].map(() => request("verified-click", click, true)));
  const booking = { name: "Пётр", telegram: "private", email: "private@invalid.invalid", consent: true,
    date: execFileSync("php", ["-r", 'echo date("Y-m-d", strtotime("next monday +1 week"));'], { encoding: "utf8" }), slot: "10:00" };
  assert.equal((await request("booking", { ...booking, consent: false })).status, 400);
  assert.equal((await request("booking", booking)).confirmed, true);
  assert.equal((await request("booking", booking)).status, 409);

  // Имитация закрытого окна исключительно во временной базе.
  sql("UPDATE collection SET first_day='2020-01-01'; UPDATE events SET day='2020-01-02'");
  const data = report("2020-01-01","2020-01-02");
  assert.equal(data.complete, true);
  assert.deepEqual(data.daily["2020-01-01"], []);
  const rows = data.daily["2020-01-02"];
  assert.deepEqual(rows.map(r => r.kind).sort(), ["booking_confirmed","click","form_confirmed","form_confirmed"]);
  for (const row of rows) {
    assert.match(row.id, /^[0-9a-f]{64}$/);
    assert.deepEqual(row, { id: row.id, kind: row.kind, test: false, honeypot: false, idea: false, repeat: false });
  }
  assert.equal(report("2020-02-31","2020-03-01").complete, false);
  assert.equal(report("2020-01-02","2020-01-01").complete, false);
  assert.equal(report("2020-01-01",first).complete, false);
  const log = join(root,"data/leads/leads.jsonl");
  renameSync(log, log+".bak");
  mkdirSync(log);
  const onlyMail = await request("lead", lead);
  assert.ok(onlyMail.ok && onlyMail.confirmed === false);
  assert.ok(readdirSync(dir).some(name => name.startsWith("gap-")));
  assert.equal((await request("lead", lead, false, false, false)).status, 500);
  writeFileSync(join(dir, "gap-2020-01-02"), "");
  assert.equal(report("2020-01-01","2020-01-02").complete, false);
});
