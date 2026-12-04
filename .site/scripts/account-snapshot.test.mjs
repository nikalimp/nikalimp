import assert from "node:assert/strict";
import test from "node:test";
import { normalizeAccountSnapshot } from "../src/lib/account.ts";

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
