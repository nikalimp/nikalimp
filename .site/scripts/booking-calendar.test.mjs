import test, { after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Запись на звонок и общий календарь студии. Google подменён: сети, почты и настоящих ключей нет.
const root = mkdtempSync(join(tmpdir(), "nikalimp-booking-"));
const api = join(root, "data/www/site/api");
const acc = join(root, "data/account");
cpSync(fileURLToPath(new URL("../public/api/", import.meta.url)), api, { recursive: true });
mkdirSync(acc, { recursive: true });
after(() => rmSync(root, { recursive: true, force: true }));

const file = join(api, "booking.php");
writeFileSync(file, readFileSync(file, "utf8")
  .replace("function gcal_http(", "function gcal_http_real(")
  .replaceAll("php://input", "php://stdin").replaceAll("@mail(", "fake_mail("));
writeFileSync(join(api, "studio-notify.php"), "<?php function studio_notify_lead($x){} function studio_notify_booking($x){}");

const config = (extra = "") => writeFileSync(join(acc, "config.php"),
  `<?php return array('google' => array('client_id'=>'x','client_secret'=>'x','refresh_token'=>'x'${extra}));`);
const team = ", 'studio_calendar_id'=>'studio', 'team'=>array('a'=>'main','b'=>'second')";
const date = execFileSync("php", ["-r", 'date_default_timezone_set("Europe/Moscow"); echo date("Y-m-d", strtotime("next monday"));'], { encoding: "utf8" });

function call(action, { busy = {}, errors = [], insert = 200, input = null } = {}) {
  rmSync(join(acc, "gcal-busy-team.json"), { force: true });
  const log = join(root, "calls.jsonl");
  rmSync(log, { force: true });
  const code = `
    $GLOBALS["mock"] = json_decode($argv[3], true);
    function fake_mail(...$a){ return true; }
    function gcal_http($m, $url, $body = null, $token = null, $form = false) {
      $k = $GLOBALS["mock"];
      file_put_contents($k["log"], json_encode([$url, $body]) . "\\n", FILE_APPEND);
      if (strpos($url, "oauth2")) return [200, ["access_token" => "t", "expires_in" => 3000]];
      if (strpos($url, "freeBusy")) {
        $r = [];
        foreach ($body["items"] as $i) $r[$i["id"]] = in_array($i["id"], $k["errors"])
          ? ["errors" => [["reason" => "notFound"]], "busy" => []] : ["busy" => $k["busy"][$i["id"]] ?? []];
        return [200, ["calendars" => $r]];
      }
      $studio = strpos($url, "/calendars/studio/") !== false;
      return $studio && $k["insert"] !== 200 ? [$k["insert"], null] : [200, ["id" => "e1", "hangoutLink" => "https://meet.invalid/x"]];
    }
    $_SERVER["REQUEST_METHOD"] = $argv[2] === "book" ? "POST" : "GET";
    $_SERVER["CONTENT_TYPE"] = "application/json";
    $_SERVER["REMOTE_ADDR"] = (string)mt_rand();
    $_GET["a"] = $argv[2];
    register_shutdown_function(function(){ echo "\\n", http_response_code(); });
    require $argv[1];`;
  const out = execFileSync("php", ["-r", code, "booking.php", action, JSON.stringify({ busy, errors, insert, log })],
    { cwd: api, encoding: "utf8", input: JSON.stringify(input ?? {}), stdio: ["pipe", "pipe", "pipe"] });
  const at = out.lastIndexOf("\n");
  const calls = existsSync(log) ? readFileSync(log, "utf8").trim().split("\n").map(JSON.parse) : [];
  return { status: Number(out.slice(at + 1)) || 200, body: JSON.parse(out.slice(0, at) || "{}"), calls };
}
const at = (h) => [{ start: `${date}T${h}:00+03:00`, end: `${date}T${h}:30+03:00` }];
const slots = (r) => r.body.days.find((d) => d.date === date)?.slots ?? [];

test("слот закрыт, если занят любой календарь команды", () => {
  config(team);
  const r = call("slots", { busy: { primary: at("10"), studio: at("11"), second: at("12") } });
  assert.equal(r.status, 200);
  const free = JSON.stringify(slots(r));
  for (const h of ["10:00", "11:00", "12:00"]) assert.ok(!free.includes(h), h);
  assert.ok(free.includes("14:00"));
});

test("без доступа к личному календарю запись работает, без общего — нет", () => {
  config(team);
  assert.equal(call("slots", { errors: ["second"] }).status, 200);
  assert.equal(call("slots", { errors: ["studio"] }).status, 503);
  assert.equal(call("slots", { errors: ["primary"] }).status, 503);
});

test("без настройки студии проверяется только основной календарь", () => {
  config();
  const r = call("slots");
  assert.equal(r.status, 200);
  assert.deepEqual(r.calls.find(([u]) => u.includes("freeBusy"))[1].items, [{ id: "primary" }]);
});

test("встреча создаётся в общем календаре, при отказе — в основном", () => {
  config(team);
  const input = { name: "Пётр", telegram: "private", email: "private@invalid.invalid", consent: true, date, slot: "14:00" };
  const events = (r) => r.calls.map(([u]) => u).filter((u) => u.includes("/events"));
  const ok = call("book", { input });
  assert.equal(ok.status, 200);
  assert.equal(events(ok).length, 1);
  assert.match(events(ok)[0], /calendars\/studio\//);
  const denied = call("book", { input: { ...input, slot: "15:00" }, insert: 403 });
  assert.match(events(denied)[1], /calendars\/primary\//);
  const broken = call("book", { input: { ...input, slot: "16:00" }, insert: 500 });
  assert.equal(events(broken).length, 1);
});
