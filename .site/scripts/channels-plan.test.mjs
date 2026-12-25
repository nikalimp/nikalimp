// node --test scripts/channels-plan.test.mjs — повтор публикации не шлёт пост второй раз.
import test from "node:test";
import assert from "node:assert/strict";
import { wantChannel, inRun, processPost } from "./channels-plan.mjs";

const mk = (over = {}) => ({
  tg: { enabled: true, label: "Telegram", calls: 0, send: async function () { this.calls++; return "https://t.me/c/1"; }, ...over.tg },
  max: { enabled: true, label: "Max", calls: 0, send: async function () { this.calls++; return "mid-1"; }, ...over.max },
});
const run = (r, senders, opts = {}) => processPost({ slug: "a" }, r, senders, opts, { save: () => run.saves.push(JSON.stringify(r)) });
run.saves = [];

test("повтор шлёт только канал с ошибкой, отправленный не трогает", async () => {
  const s = mk(); const r = { tg: "https://t.me/c/1", max: "error", max_error: "fetch failed" };
  await run(r, s);
  assert.equal(s.tg.calls, 0);
  assert.equal(s.max.calls, 1);
  assert.equal(r.max, "mid-1");
  assert.equal(r.max_error, undefined);
});

test("второй запуск после успеха ничего не шлёт", async () => {
  const s = mk(); const r = {};
  await run(r, s); await run(r, s);
  assert.equal(s.tg.calls, 1);
  assert.equal(s.max.calls, 1);
});

test("сбой второго канала не стирает запись об отправке первого и реестр сохранён до него", async () => {
  run.saves = [];
  const s = mk({ max: { send: async () => { throw new Error("fetch failed"); } } }); const r = {};
  await run(r, s);
  assert.equal(r.tg, "https://t.me/c/1");
  assert.equal(r.max, "error");
  assert.ok(run.saves[0].includes('"tg":"https://t.me/c/1"') && !run.saves[0].includes('"max"'));
  const s2 = mk(); await run(r, s2);
  assert.equal(s2.tg.calls, 0);
  assert.equal(s2.max.calls, 1);
});

test("force поднимает off и skip, но не повторяет отправленное; resend повторяет", () => {
  assert.equal(wantChannel("off", {}), false);
  assert.equal(wantChannel("off", { force: true }), true);
  assert.equal(wantChannel("skip", { force: true }), true);
  assert.equal(wantChannel("https://t.me/c/1", { force: true }), false);
  assert.equal(wantChannel("https://t.me/c/1", { force: true, resend: true }), true);
  assert.equal(wantChannel(undefined, {}), true);
});

test("выключенный канал получает off без отправки", async () => {
  const s = mk({ tg: { enabled: false } }); const r = {};
  await run(r, s);
  assert.equal(r.tg, "off");
  assert.equal(s.tg.calls, 0);
});

test("retryErrors берёт старые статьи с error, обычный запуск — нет", () => {
  const w = { today: "2026-12-25", since: "2026-12-22" };
  const old = { slug: "a", date: "2026-12-14" };
  assert.equal(inRun(old, { tg: "error" }, w), false);
  assert.equal(inRun(old, { tg: "error" }, { ...w, retryErrors: true }), true);
  assert.equal(inRun(old, { tg: "https://t.me/c/1" }, { ...w, retryErrors: true }), false);
  assert.equal(inRun({ ...old, channels: "no" }, { tg: "error" }, { ...w, retryErrors: true }), false);
});
