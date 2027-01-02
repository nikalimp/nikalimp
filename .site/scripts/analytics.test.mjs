import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { randomFillSync } from "node:crypto";

const analyticsScript = readFileSync(new URL("../public/analytics-runtime", import.meta.url), "utf8");

function createEnv({ cookie = "", path = "/services/?utm_source=tg", referrer = "https://t.me/channel", queue } = {}) {
  const store = new Map();
  const localStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => { store.set(k, v); },
    removeItem: (k) => { store.delete(k); },
  };
  const winListeners = new Map();
  const docListeners = new Map();
  const injectedScripts = [];
  const fetchCalls = [];

  const window = {
    addEventListener(type, fn) {
      const list = winListeners.get(type) ?? [];
      list.push(fn);
      winListeners.set(type, list);
    },
    dispatchEvent(type) {
      for (const fn of winListeners.get(type) ?? []) fn();
    },
  };
  if (queue) window.__nkAnalyticsQueue = queue;

  const head = {
    appendChild(node) {
      injectedScripts.push(node);
    },
  };

  const document = {
    cookie,
    referrer,
    scripts: injectedScripts,
    head,
    addEventListener(type, fn) {
      const list = docListeners.get(type) ?? [];
      list.push(fn);
      docListeners.set(type, list);
    },
    createElement(tag) {
      return { tagName: tag.toUpperCase(), async: 0, src: "" };
    },
    getElementsByTagName() {
      return [];
    },
  };

  const fetch = (url, opts) => {
    fetchCalls.push({ url, opts });
    return Promise.resolve({ ok: true });
  };

  const crypto = {
    getRandomValues(arr) {
      return randomFillSync(arr);
    },
  };

  runInNewContext(analyticsScript, {
    URL,
    URLSearchParams,
    location: new URL(path, "https://nikalimp.ru"),
    document,
    localStorage,
    window,
    fetch,
    crypto,
    Uint8Array,
    Array,
  });

  const dispatchClick = (link, isTrusted = true) => {
    const event = {
      isTrusted,
      target: {
        closest: (sel) => (sel === "a[href]" ? link : null),
      },
    };
    for (const fn of docListeners.get("click") ?? []) fn(event);
  };

  return { window, document, localStorage, store, injectedScripts, fetchCalls, dispatchClick };
}

test("без согласия аналитика не запускается и не шлёт события", () => {
  for (const cookie of ["", "nk_analytics=no"]) {
    const env = createEnv({ cookie });
    assert.equal(env.window.ym, undefined);
    assert.equal(env.window.leadSource, undefined);
    assert.equal(env.store.size, 0);
    assert.equal(env.injectedScripts.length, 0);

    env.window.__nkAnalytics.goal("booking_open");
    env.dispatchClick({ protocol: "tel:", hostname: "", pathname: "" });
    assert.equal(env.fetchCalls.length, 0);
  }
});

test("согласие запускает атрибуцию и Метрику ровно один раз", () => {
  const env = createEnv({ cookie: "" });
  assert.equal(env.window.ym, undefined);

  env.document.cookie = "nk_analytics=yes";
  env.window.dispatchEvent("analytics-accepted");

  assert.equal(typeof env.window.ym, "function");
  assert.equal(env.injectedScripts.length, 1);
  assert.equal(env.injectedScripts[0].src, "https://mc.yandex.ru/metrika/tag.js?id=113548506");
  assert.equal(env.window.leadSource.landing, "/services/");
  assert.equal(env.window.leadSource.utm_source, "tg");
  assert.equal(env.window.ym.a.length, 1);
  assert.equal(env.window.ym.a[0][0], 113548506);
  assert.equal(env.window.ym.a[0][1], "init");

  // Повторное событие не дублирует инициализацию и тег.
  env.window.dispatchEvent("analytics-accepted");
  assert.equal(env.injectedScripts.length, 1);
  assert.equal(env.window.ym.a.length, 1);
});

test("цели, проверенные клики и отзыв согласия", () => {
  const env = createEnv({ cookie: "nk_analytics=yes" });
  assert.equal(env.window.ym.a.length, 1);

  // Диагностическая цель уходит и в Метрику, и в verified-click.php.
  env.window.__nkAnalytics.goal("booking_open");
  assert.equal(env.window.ym.a.at(-1)[1], "reachGoal");
  assert.equal(env.window.ym.a.at(-1)[2], "booking_open");
  assert.equal(env.fetchCalls.length, 1);
  assert.equal(env.fetchCalls[0].url, "/api/verified-click.php");
  assert.equal(env.fetchCalls[0].opts.keepalive, true);
  assert.equal(env.fetchCalls[0].opts.referrerPolicy, "no-referrer");
  const body = JSON.parse(env.fetchCalls[0].opts.body);
  assert.equal(body.goal, "booking_open");
  assert.equal(body.consent, true);
  assert.match(body.id, /^[0-9a-f]{32}$/);

  // Серверные подтверждения уходят только в Метрику.
  for (const serverGoal of ["lead_submit", "booking_confirmed"]) {
    env.window.__nkAnalytics.goal(serverGoal);
    assert.equal(env.window.ym.a.at(-1)[2], serverGoal);
  }
  assert.equal(env.fetchCalls.length, 1);

  // Контактные клики: доверенные срабатывают, недоверенные и чужие — нет.
  env.dispatchClick({ protocol: "tel:", hostname: "", pathname: "" }, false);
  env.dispatchClick({ protocol: "https:", hostname: "t.me", pathname: "/other" }, true);
  assert.equal(env.fetchCalls.length, 1);

  env.dispatchClick({ protocol: "tel:", hostname: "", pathname: "" }, true);
  env.dispatchClick({ protocol: "mailto:", hostname: "", pathname: "" }, true);
  env.dispatchClick({ protocol: "https:", hostname: "calendar.notion.so", pathname: "/meet/x" }, true);
  env.dispatchClick({ protocol: "https:", hostname: "t.me", pathname: "/nikitaaalimpiev" }, true);
  assert.deepEqual(
    env.fetchCalls.slice(1).map((c) => JSON.parse(c.opts.body).goal),
    ["click_phone", "click_email", "booking_external_click", "click_telegram"],
  );

  // После отзыва согласия события больше не уходят.
  env.document.cookie = "nk_analytics=no";
  const countBefore = env.fetchCalls.length;
  const ymBefore = env.window.ym.a.length;
  env.window.__nkAnalytics.goal("booking_open");
  env.dispatchClick({ protocol: "tel:", hostname: "", pathname: "" }, true);
  assert.equal(env.fetchCalls.length, countBefore);
  assert.equal(env.window.ym.a.length, ymBefore);
});

test("очередь целей до загрузки скрипта проигрывается только при согласии", () => {
  const withConsent = createEnv({ cookie: "nk_analytics=yes", queue: ["booking_open", "lead_submit"] });
  assert.equal(withConsent.window.__nkAnalyticsQueue.length, 0);
  assert.deepEqual(
    Array.from(withConsent.window.ym.a.slice(1), (args) => args[2]),
    ["booking_open", "lead_submit"],
  );
  assert.equal(withConsent.fetchCalls.length, 1);

  const withoutConsent = createEnv({ cookie: "", queue: ["booking_open"] });
  assert.equal(withoutConsent.window.ym, undefined);
  assert.equal(withoutConsent.fetchCalls.length, 0);
});

test("шаблон, подвал и кеширование отделены от даты сборки и аналитики", () => {
  const layout = readFileSync(new URL("../src/app/layout.tsx", import.meta.url), "utf8");
  const footer = readFileSync(new URL("../src/components/footer.tsx", import.meta.url), "utf8");
  const htaccess = readFileSync(new URL("../public/.htaccess", import.meta.url), "utf8");

  assert.match(layout, /<script src="\/analytics\.js" defer \/>/);
  assert.doesNotMatch(layout, /mc\.yandex\.ru\/metrika/);
  assert.doesNotMatch(layout, /lead-source\.inline\.js/);
  assert.equal(existsSync(new URL("../src/lib/lead-source.inline.js", import.meta.url)), false);

  assert.doesNotMatch(footer, /new Date\(/);
  assert.doesNotMatch(footer, /Сайт обновлён/);

  assert.match(htaccess, /<Files "analytics-runtime">\s+ForceType application\/javascript\s+Header set Cache-Control "public, max-age=0, must-revalidate"/);
});

test("загрузчик ждёт согласия и не дублирует подключение", () => {
  const loader = readFileSync(new URL("../public/analytics.js", import.meta.url), "utf8");
  let accept;
  const scripts = [];
  const document = {
    cookie: "nk_analytics=no",
    getElementById: (id) => scripts.find(s => s.id === id),
    createElement: () => ({}),
    head: { appendChild: s => scripts.push(s) },
  };
  runInNewContext(loader, {document, window: {addEventListener(event, fn) {
    assert.equal(event, "analytics-accepted");
    accept = fn;
  }}});
  accept();
  assert.equal(scripts.length, 0);
  document.cookie = "other=1; nk_analytics=yes";
  accept();
  accept();
  assert.deepEqual(scripts.map(s => s.src), ["/analytics-runtime"]);
});
