import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { execFileSync } from "node:child_process";

const script = readFileSync(new URL("../public/analytics-runtime", import.meta.url), "utf8");
function storage() {
  const entries = new Map();
  return { getItem: key => entries.get(key), setItem: (key, value) => entries.set(key, value) };
}
function visit(localStorage, path, referrer = "") {
  const window = { addEventListener() {} };
  const head = { appendChild() {} };
  const document = {
    cookie: "nk_analytics=yes",
    referrer,
    scripts: [],
    head,
    addEventListener() {},
    createElement: () => ({}),
    getElementsByTagName: () => [],
  };
  runInNewContext(script, {
    URL, URLSearchParams, location: new URL(path, "https://nikalimp.ru"), document, localStorage, window,
  });
  return { ...window.leadSource };
}

test("первый источник сохраняется при повторном заходе с другими метками", () => {
  const store = storage();
  const first = visit(store, "/first/?utm_source=news&utm_medium=email&utm_campaign=spring&utm_content=button&utm_term=demo#top", "https://news.example/path?q=test");
  assert.deepEqual(first, { landing: "/first/", referrer: "news.example", utm_source: "news", utm_medium: "email",
    utm_campaign: "spring", utm_content: "button", utm_term: "demo" });
  assert.deepEqual(visit(store, "/next/?utm_source=other", "https://ads.example/"), first);
});

test("прямой заход и переход со своего домена", () => {
  for (const ref of ["", "https://nikalimp.ru/from", "https://www.nikalimp.ru/from"]) {
    const store = storage();
    const first = visit(store, "/?unused=yes", ref);
    assert.equal(first.landing, "/");
    assert.ok(Object.entries(first).every(([k, v]) => k === "landing" || v === ""));
    assert.deepEqual(visit(store, "/?utm_source=other"), first);
  }
});

test("недоступное или повреждённое хранилище и мусор в URL", () => {
  const fail = () => { throw new Error("storage unavailable"); };
  for (const store of [{ getItem: fail, setItem: fail }, { getItem: () => "{", setItem: fail }]) {
    const result = visit(store, "/?utm_source=%3Cb%3Edemo%3C/b%3E%0A&utm_term=" + "я".repeat(210), "invalid");
    assert.equal(result.utm_source, "demo");
    assert.equal(result.utm_term, "я".repeat(200));
    assert.equal(result.referrer, "");
  }
});

test("PHP очищает поля недоверенного запроса", () => {
  const clean = input => JSON.parse(execFileSync("php", ["-r",
    'require "public/api/lead-source.php"; echo json_encode(lead_source(json_decode(stream_get_contents(STDIN), true)));',
  ], { input: JSON.stringify(input), encoding: "utf8" }));
  const result = clean({ utm_source: ["bad"], utm_medium: " <b>demo</b>\n", utm_campaign: "я".repeat(201),
    landing: "/page/?private=1#test", referrer: "NEWS.EXAMPLE" });
  assert.deepEqual(result, { utm_source: "", utm_medium: "demo", utm_campaign: "я".repeat(200), utm_content: "",
    utm_term: "", landing: "/page/", referrer: "news.example" });
  assert.equal(clean({ referrer: "https://news.example/path?q=1" }).referrer, "");
  assert.equal(clean({ referrer: "www.nikalimp.ru", landing: "//news.example/" }).landing, "");
  assert.equal(clean({ referrer: "www.nikalimp.ru" }).referrer, "");
});
