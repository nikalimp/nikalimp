import { audit, priorities, score, scoreDetails, type Facts, type Status } from "@/lib/audit";

/** Итог SEO + GEO-аудита: общий балл с учётом блокера L0, разделы, топ проблем и группы. */
export function buildSeoReport(facts: Facts) {
  const siteGroups = audit(facts, "site");
  const seoGroups = audit(facts, "seo");
  const geoGroups = audit(facts, "geo");
  const allGroups = [...siteGroups, ...seoGroups, ...geoGroups];
  const checks = allGroups.flatMap((g) => g.checks);

  const siteScore = scoreDetails(siteGroups);
  const seoScore = scoreDetails(seoGroups);
  const geoScore = scoreDetails(geoGroups);
  const l0Blocked = siteScore.l0Blocked || seoScore.l0Blocked || geoScore.l0Blocked;

  const sections = [
    { label: "Техника", score: siteScore.score },
    { label: "SEO", score: seoScore.score },
    { label: "GEO (L0–L3)", score: geoScore.score },
  ];
  const avgRaw = Math.round(
    (siteScore.scoreIfIndexable + seoScore.scoreIfIndexable + geoScore.scoreIfIndexable) / 3,
  );
  const avgActual = Math.round(sections.reduce((s, x) => s + x.score, 0) / sections.length);
  const total = l0Blocked ? Math.min(avgActual, 25) : avgActual;

  const seen = new Set<string>();
  const top = priorities(allGroups, 16)
    .filter((c) => {
      const k = c.title.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, 8)
    .map((c) => ({ id: c.id, title: c.title, detail: c.fix || c.why, status: c.status, value: c.value }));

  const counts = checks.reduce((acc, c) => ({ ...acc, [c.status]: (acc[c.status] ?? 0) + 1 }), {} as Record<Status, number>);

  const groups = [...siteGroups, ...seoGroups].map((g) => ({
    title: g.title,
    score: score([g]),
    pass: g.checks.filter((c) => c.status === "pass").length,
    warn: g.checks.filter((c) => c.status === "warn" && !c.advisory).length,
    fail: g.checks.filter((c) => c.status === "fail" && !c.advisory).length,
  }));

  return {
    total,
    report: {
      counts,
      sections,
      top,
      groups,
      l0Blocked,
      scoreIfIndexable: avgRaw,
      checks: Object.fromEntries(checks.map(({ id, status }) => [id, status])),
    },
  };
}

/** Запрос к проверке сайта. fresh — без кэша сервера (30 минут). */
export async function fetchAuditFacts(url: string, fresh = false): Promise<Facts> {
  const r = await fetch("/api/audit.php", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url, fresh }),
  });
  const d = await r.json().catch(() => ({ error: "Сервер проверки не ответил" }));
  if (!r.ok || !d.ok) throw new Error(d.error || "Не удалось проверить сайт");
  return d.facts as Facts;
}
