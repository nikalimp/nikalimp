import { audit, priorities, score, type Facts, type Status } from "@/lib/audit";

/** Итог SEO-аудита: общий балл, разделы, топ проблем и группы. Один расчёт для кабинета и экрана входа. */
export function buildSeoReport(facts: Facts) {
  const siteGroups = audit(facts, "site");
  const seoGroups = audit(facts, "seo");
  const allGroups = [...siteGroups, ...seoGroups];
  const checks = allGroups.flatMap((g) => g.checks);

  const sections = [
    { label: "Техника", score: score(siteGroups) },
    { label: "SEO", score: score(seoGroups) },
  ];
  const total = Math.round(sections.reduce((s, x) => s + x.score, 0) / sections.length);

  const seen = new Set<string>();
  const top = priorities(allGroups, 12)
    .filter((c) => {
      const k = c.title.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, 8)
    .map((c) => ({ id: c.id, title: c.title, detail: c.fix || c.why, status: c.status, value: c.value }));

  const counts = checks.reduce((acc, c) => ({ ...acc, [c.status]: (acc[c.status] ?? 0) + 1 }), {} as Record<Status, number>);

  const groups = allGroups.map((g) => ({
    title: g.title,
    score: score([g]),
    pass: g.checks.filter((c) => c.status === "pass").length,
    warn: g.checks.filter((c) => c.status === "warn").length,
    fail: g.checks.filter((c) => c.status === "fail").length,
  }));

  return {
    total,
    report: { counts, sections, top, groups, checks: Object.fromEntries(checks.map(({ id, status }) => [id, status])) },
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
