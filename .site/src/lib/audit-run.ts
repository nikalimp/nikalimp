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

/** Хост без протокола и www: по нему превью до входа находит проект после входа. */
export function auditHost(site: string): string {
  try {
    return new URL(site.includes("://") ? site : `https://${site}`).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

type SeoReport = ReturnType<typeof buildSeoReport>;
const TEASER_TTL_MS = 60 * 60 * 1000;
const teaserKey = (host: string) => `nk_teaser_report_${host}`;

/** Сохраняет полный отчёт превью, чтобы после входа не проверять сайт второй раз. Живёт час в localStorage: вход по кнопке из бота может открыть новую вкладку. */
export function keepTeaserReport(site: string, result: SeoReport) {
  const host = auditHost(site);
  if (!host) return;
  try {
    localStorage.setItem(teaserKey(host), JSON.stringify({ at: Date.now(), result }));
  } catch {}
}

/** Забирает отчёт превью для проекта (один раз). Устаревший или битый отчёт не возвращает. */
export function takeTeaserReport(host: string): SeoReport | null {
  try {
    const raw = localStorage.getItem(teaserKey(host));
    if (!raw) return null;
    localStorage.removeItem(teaserKey(host));
    const saved = JSON.parse(raw) as { at?: number; result?: SeoReport };
    if (!saved.result || typeof saved.result.total !== "number" || !saved.at || Date.now() - saved.at > TEASER_TTL_MS) return null;
    return saved.result;
  } catch {
    return null;
  }
}

const LOGIN_SITE_KEY = "nk_login_site";

/** Запоминает сайт из заявки на время входа: кнопка из бота может открыть кабинет в новой вкладке. */
export function keepLoginSite(site: string) {
  try {
    localStorage.setItem(LOGIN_SITE_KEY, JSON.stringify({ at: Date.now(), site }));
  } catch {}
}

/** Сайт из заявки, если вход начали не раньше часа назад. Читается один раз. */
export function takeLoginSite(): string {
  try {
    const raw = localStorage.getItem(LOGIN_SITE_KEY);
    localStorage.removeItem(LOGIN_SITE_KEY);
    if (!raw) return "";
    const saved = JSON.parse(raw) as { at?: number; site?: string };
    if (typeof saved.site !== "string" || !saved.at || Date.now() - saved.at > TEASER_TTL_MS) return "";
    return saved.site;
  } catch {
    return "";
  }
}
