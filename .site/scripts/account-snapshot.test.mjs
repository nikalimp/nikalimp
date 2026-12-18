import assert from "node:assert/strict";
import test from "node:test";
import { normalizeAccountSnapshot, normalizeGenerativeAi } from "../src/lib/account.ts";

test("the account reads legacy and NikitOS SEO snapshots together", () => {
  const daily = [{ date: "2026-11-30", clicks: 4, impressions: 50 }];
  const totals = { clicks: 4, impressions: 50, ctr: 0.08, position: 12 };
  const snapshot = normalizeAccountSnapshot({
    site: "example.invalid",
    updatedAt: "2026-12-01T00:00:00Z",
    analytics: {
      host: "example.invalid",
      fetchedAt: 1796083200000,
      sources: [
        { ...totals, source: "yandex", daily, queries: [{ ...totals, query: "old query" }] },
        {
          ...totals,
          source: "google",
          series: daily,
          queries: [{ ...totals, text: "new query" }, { ...totals, text: " " }],
        },
      ],
    },
  });
  const [yandex, google] = snapshot.analytics.sources;
  assert.deepEqual(yandex.daily, daily);
  assert.deepEqual(google.daily, daily);
  assert.deepEqual(yandex.queries.map(({ query }) => query), ["old query"]);
  assert.deepEqual(google.queries.map(({ query }) => query), ["new query"]);
  assert.equal(normalizeAccountSnapshot(null), null);
});

test("the account reads Google AI search (generativeAi) and survives old snapshots", () => {
  const totals = { clicks: 900, impressions: 330000, ctr: 0.0027, position: 9.1 };
  const generativeAi = {
    clicks: 208,
    impressions: 18968,
    ctr: 0.011,
    shareOfImpressions: 0.0575,
    prev: { clicks: 136, impressions: 12875, ctr: 0.0106 },
  };
  const read = (sources) =>
    normalizeAccountSnapshot({ site: "example.invalid", updatedAt: "2026-12-18T00:00:00Z", analytics: { host: "example.invalid", fetchedAt: 0, sources } });

  const [yandex, google] = read([
    { ...totals, source: "yandex", generativeAi },
    { ...totals, source: "google", generativeAi },
  ]).analytics.sources;
  assert.deepEqual(google.generativeAi, generativeAi);
  assert.equal(google.clicks, 900);
  assert.equal("generativeAi" in yandex, false);

  assert.equal(read([{ ...totals, source: "google" }]).analytics.sources[0].generativeAi, null);
  for (const bad of [null, "x", {}, { clicks: "1", impressions: 2 }]) {
    assert.equal(read([{ ...totals, source: "google", generativeAi: bad }]).analytics.sources[0].generativeAi, null);
  }

  const partial = normalizeGenerativeAi({ clicks: 3, impressions: 120, shareOfImpressions: 7, prev: null });
  assert.deepEqual(partial, { clicks: 3, impressions: 120, ctr: 0.025, shareOfImpressions: 1, prev: null });
});
