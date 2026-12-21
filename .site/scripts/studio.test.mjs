// Тесты вспомогательных функций Студии (src/lib/studio.ts): адреса разделов, суммы, дни, перенос на доске.
import assert from "node:assert/strict";
import test from "node:test";
import { daysOnStage, formatDays, formatRub, groupBoard, moveDeal, parseRub, parseStudioRoute, studioHash } from "../src/lib/studio.ts";

test("адрес раздела читается из хэша и собирается обратно", () => {
  assert.deepEqual(parseStudioRoute("#studio/strategy"), { view: "strategy", params: {} });
  assert.deepEqual(parseStudioRoute("#studio"), { view: "board", params: {} });
  assert.deepEqual(parseStudioRoute("#studio/deal/12"), { view: "deal", id: 12, params: {} });
  assert.deepEqual(parseStudioRoute("#studio/clients?q=алёна&page=2"), { view: "clients", params: { q: "алёна", page: "2" } });
  assert.deepEqual(parseStudioRoute("#studio/client/abc"), { view: "clients", params: {} });
  assert.deepEqual(parseStudioRoute("#studio/journal?entity=deal"), { view: "journal", params: { entity: "deal" } });
  assert.deepEqual(parseStudioRoute("#studio/leads"), { view: "leads", params: {} });
  assert.deepEqual(parseStudioRoute("#studio/signals"), { view: "signals", params: {} });
  assert.deepEqual(parseStudioRoute("#studio/unknown"), { view: "board", params: {} });
  assert.equal(studioHash({ view: "leads", params: {} }), "#studio/leads");
  assert.equal(studioHash({ view: "signals", params: {} }), "#studio/signals");
  assert.equal(studioHash({ view: "board", params: {} }), "#studio");
  assert.equal(studioHash({ view: "deal", id: 5, params: {} }), "#studio/deal/5");
  assert.equal(studioHash({ view: "clients", params: { q: "ёлка", page: "", sort: "name" } }), "#studio/clients?q=%D1%91%D0%BB%D0%BA%D0%B0&sort=name");
});

test("сумма в рублях с пробелами в тысячах", () => {
  assert.equal(formatRub(50000), "50 000 ₽");
  assert.equal(formatRub(1234567), "1 234 567 ₽");
  assert.equal(formatRub(0), "0 ₽");
  assert.equal(formatRub(null), "—");
  assert.equal(parseRub("50 000 ₽"), 50000);
  assert.equal(parseRub(""), null);
  assert.equal(parseRub("12,5"), undefined);
  assert.equal(parseRub("-3"), undefined);
});

test("дни на этапе и подпись", () => {
  const now = Date.parse("2026-12-17T12:00:00Z");
  assert.equal(daysOnStage("2026-12-17T08:00:00Z", now), 0);
  assert.equal(daysOnStage("2026-12-15T12:00:00Z", now), 2);
  assert.equal(formatDays(0), "сегодня");
  assert.equal(formatDays(1), "1\u00A0день");
  assert.equal(formatDays(3), "3\u00A0дня");
  assert.equal(formatDays(5), "5\u00A0дней");
  assert.equal(formatDays(11), "11\u00A0дней");
  assert.equal(formatDays(21), "21\u00A0день");
  assert.equal(formatDays(22), "22\u00A0дня");
});

const deal = (id, stage_id, position) => ({ id, stage_id, position, title: `D${id}` });

test("доска раскладывает сделки по этапам и по месту", () => {
  const cols = groupBoard([{ id: 1 }, { id: 2 }], [deal(3, 1, 1), deal(4, 1, 0), deal(5, 2, 0), deal(6, 9, 0)]);
  assert.deepEqual(cols.get(1).map((d) => d.id), [4, 3]);
  assert.deepEqual(cols.get(2).map((d) => d.id), [5]);
  assert.equal(cols.has(9), false);
});

test("перенос на доске сразу меняет порядок, пока ждём сервер", () => {
  const deals = [deal(1, 1, 0), deal(2, 1, 1), deal(3, 2, 0)];
  const moved = moveDeal(deals, 3, 1, 1);
  const cols = groupBoard([{ id: 1 }, { id: 2 }], moved);
  assert.deepEqual(cols.get(1).map((d) => d.id), [1, 3, 2]);
  assert.deepEqual(cols.get(2), []);
  assert.deepEqual(groupBoard([{ id: 1 }], moveDeal(deals, 1, 1, 5)).get(1).map((d) => d.id), [2, 1]);
});

test("переход к задачам клиента и сделки сохраняет фильтры", () => {
  const hash = "#studio/tasks?client=4&deal=5";
  assert.deepEqual(parseStudioRoute(hash), {view:"tasks",params:{client:"4",deal:"5"}});
  assert.equal(studioHash(parseStudioRoute(hash)),hash);
});

test("календарь открывается по прямой ссылке", () => {
  assert.equal(studioHash(parseStudioRoute("#studio/calendar")), "#studio/calendar");
});
