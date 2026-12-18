// Типы и API-клиент личного кабинета /cabinet/

export type OnboardingAudit = {
  goal: "audit";
  site: string;
  target: string;
};

export type OnboardingSite = {
  goal: "site";
  sphere: string;
  type: string;
  features: string[];
  other: string;
  site: string;
};

export type OnboardingData = OnboardingAudit | OnboardingSite;

export type AccountUser = {
  id: number;
  tgUsername: string | null;
  tgName: string | null;
  hasTelegram: boolean;
  loginEmail: string | null;
  name: string | null;
  email: string | null;
  birthday: string | null;
  avatar: number;
  projectLimit?: number;
  onboarding: OnboardingData | null;
  onboardedAt: string | null;
  createdAt: string;
};

export type AccountProject = {
  id: number;
  url: string;
  host: string;
  createdAt: string;
  category?: string | null;
  name?: string | null;
  description?: string | null;
};

export type AccessInfo = {
  webmaster?: string;
  gsc?: string;
  bing?: string;
};

export type SeoTotals = {
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
};

/** AI-выдача Google (AI Overviews и AI Mode) из Search Console. Позиций нет: API их не отдаёт. */
export type SeoGenerativeAi = {
  clicks: number;
  impressions: number;
  ctr: number;
  /** Показы в AI-выдаче / все показы Google за период, 0…1. */
  shareOfImpressions: number;
  prev: { clicks: number; impressions: number; ctr: number } | null;
};

export type SeoSource = SeoTotals & {
  source: "all" | "yandex" | "google" | "bing" | string;
  prev?: SeoTotals | null;
  /** Только у google. Нет в старых снимках. */
  generativeAi?: SeoGenerativeAi | null;
  daily?: { date: string; clicks: number; impressions: number }[];
  queries?: { query: string; clicks: number; impressions: number; position: number }[];
};

export type SeoReport = {
  host: string;
  fetchedAt: number;
  sources: SeoSource[];
};

export type CollectionPageMetric = {
  impressions: number;
  clicks: number;
  position: number;
};

export type CollectionPage = {
  title: string;
  url: string;
  impressions: number;
  clicks: number;
  leads: number;
  position?: number;
  ctr?: number;
  google?: CollectionPageMetric;
  yandex?: CollectionPageMetric;
};

export type CollectionGroup = {
  id?: string;
  type?: string;
  prefix?: string;
  name: string;
  totalPages?: number;
  pages: CollectionPage[];
};

export type NewsItem = {
  date: string;
  title: string;
  status: "published" | "scheduled" | "draft";
  channel?: string;
  url?: string;
};

export type BlogDistribution = {
  platform: string;
  label: string;
  url: string;
  publishedAt?: string;
};

export type BlogItem = {
  date: string;
  title: string;
  slug?: string;
  url?: string;
  status: "published" | "writing" | "scheduled" | "ready" | "refresh" | "planned";
  role?: string;
  cluster?: string;
  impressions?: number;
  clicks?: number;
  leads?: number;
  position?: number;
  ctr?: number;
  google?: CollectionPageMetric;
  yandex?: CollectionPageMetric;
  distributions?: BlogDistribution[];
};

export type ActivityItem = {
  date: string;
  agent: string;
  text: string;
  url?: string;
};

export type SiteMapStatus = "index" | "noindex" | "draft" | "archive";

export type SiteMapPage = {
  path: string;
  url: string;
  title: string;
  section: string;
  status: SiteMapStatus;
  impressions: number;
  clicks: number;
  position?: number;
  ctr?: number;
  google?: CollectionPageMetric;
  yandex?: CollectionPageMetric;
};

export type SiteMapSection = {
  name: string;
  prefix: string;
  total: number;
  index: number;
  noindex: number;
  draft: number;
  archive: number;
  impressions: number;
  clicks: number;
};

export type SiteMapData = {
  updatedAt: string;
  total: number;
  counts: Record<SiteMapStatus, number>;
  sections: SiteMapSection[];
  pages: SiteMapPage[];
};

export type SocialChannel = {
  id: string;
  name: string;
  handle?: string;
  status: "connected" | "pending" | "disconnected";
  posts?: number;
  clicks?: number;
  url?: string;
};

export type ProjectQuery = {
  text: string;
  kind: "commercial" | "info" | "brand" | "geo";
  cluster?: string;
  region?: string;
  priority?: "high" | "mid" | "low";
  source?: "manual" | "gsc" | "yandex" | "wordstat" | "client" | "audit";
  targetUrl?: string;
  status?: "active" | "covered" | "paused";
  addedAt?: string;
};

export type ProjectCompetitor = {
  domain: string;
  name?: string;
  kind?: "direct" | "indirect" | "serp" | "ai";
  note?: string;
  source?: "manual" | "client" | "audit";
  addedAt?: string;
};

export type AccountSnapshot = {
  site: string;
  updatedAt: string;
  analytics?: SeoReport | null;
  collections?: CollectionGroup[];
  sitemap?: SiteMapData | null;
  channels?: SocialChannel[];
  news?: NewsItem[];
  blog?: BlogItem[];
  activity?: ActivityItem[];
  queries?: ProjectQuery[];
  competitors?: ProjectCompetitor[];
};

type SnapshotQuery = Omit<NonNullable<SeoSource["queries"]>[number], "query"> & {
  query?: string;
  text?: string;
};

type SnapshotSource = Omit<SeoSource, "queries" | "generativeAi"> & {
  series?: SeoSource["daily"];
  queries?: SnapshotQuery[];
  generativeAi?: unknown;
};

export type AccountSnapshotResponse = Omit<AccountSnapshot, "analytics"> & {
  analytics?: (Omit<SeoReport, "sources"> & { sources: SnapshotSource[] }) | null;
};

const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

function genAiTotals(raw: unknown): SeoGenerativeAi["prev"] {
  if (!raw || typeof raw !== "object") return null;
  const { clicks, impressions, ctr } = raw as Record<string, unknown>;
  if (!finite(clicks) || !finite(impressions)) return null;
  return { clicks, impressions, ctr: finite(ctr) ? ctr : impressions > 0 ? clicks / impressions : 0 };
}

/** Проверяет generativeAi из снимка. Старые снимки без поля и битые значения дают null. */
export function normalizeGenerativeAi(raw: unknown): SeoGenerativeAi | null {
  const cur = genAiTotals(raw);
  if (!cur) return null;
  const share = (raw as Record<string, unknown>).shareOfImpressions;
  return {
    ...cur,
    shareOfImpressions: finite(share) ? Math.min(1, Math.max(0, share)) : 0,
    prev: genAiTotals((raw as Record<string, unknown>).prev),
  };
}

export function normalizeAccountSnapshot(snapshot: AccountSnapshotResponse | null): AccountSnapshot | null {
  if (!snapshot) return null;
  const { analytics, ...content } = snapshot;
  if (!analytics || !Array.isArray(analytics.sources)) return { ...content, analytics: null };
  const sources = analytics.sources.map(({ series, queries, generativeAi, ...source }) => ({
    ...source,
    ...(source.source === "google" ? { generativeAi: normalizeGenerativeAi(generativeAi) } : {}),
    daily: source.daily ?? series,
    queries: queries?.flatMap(({ query, text, ...metrics }) => {
      const label = query?.trim() || text?.trim();
      return label ? [{ ...metrics, query: label }] : [];
    }),
  }));
  return { ...content, analytics: { ...analytics, sources } };
}

export type AuditRecord = {
  id: number;
  project_id?: number;
  url: string;
  mode: "full" | "site" | "seo" | "geo";
  score: number;
  report: {
    prevScore?: number;
    l0Blocked?: boolean;
    scoreIfIndexable?: number;
    counts?: Record<string, number>;
    sections?: { label: string; score: number }[];
    top?: { id?: string; title: string; detail: string; status: string; value?: string }[];
    groups?: { title: string; score: number; pass: number; warn: number; fail: number }[];
    verification?: { title: string; status: string; value?: string }[];
    checks?: Record<string, string>;
  } | null;
  summary: string | null;
  created_at: string;
};

export type ReportHealthBot = {
  agent: string;
  status: number;
  allowed: boolean;
};

export type ReportHealth = {
  checkedAt: string;
  homeStatus: number;
  robotsStatus: number;
  bots: ReportHealthBot[];
  formStatus?: string | null;
  pagespeedMobile?: number | null;
  pagespeedUrl?: string | null;
  actionsStatus?: string | null;
};

export type ReportSeoPeriod = {
  periodLabel: string;
  prevPeriodLabel?: string;
  clicks: number;
  prevClicks?: number | null;
  impressions?: number | null;
  prevImpressions?: number | null;
  position?: number | null;
  prevPosition?: number | null;
  ctr?: number | null;
  /** AI-выдача Google; только у google, в старых отчётах нет. */
  generativeAi?: {
    clicks: number;
    impressions: number;
    ctr: number;
    shareOfImpressions: number | null;
    prevClicks: number | null;
    prevImpressions: number | null;
    prevCtr: number | null;
  } | null;
};

export type ReportPublication = {
  date: string;
  title: string;
  url?: string | null;
  clicks?: number | null;
  impressions?: number | null;
};

export type ProjectReport = {
  id: string;
  date: string;
  createdAt: string;
  period: string;
  prevPeriod?: string;
  source: "weekly" | "monthly" | "live";
  host: string;
  projectName: string;
  summary: string[];
  signals?: string[];
  health: ReportHealth;
  seo?: {
    google?: ReportSeoPeriod | null;
    yandex?: ReportSeoPeriod | null;
    bing?: ReportSeoPeriod | null;
  };
  leads?: {
    label: string;
    count: number;
    prevCount?: number | null;
    periodLabel?: string;
  } | null;
  publications?: {
    count: number;
    prevCount?: number | null;
    items: ReportPublication[];
  } | null;
  notes?: string[];
};

export type MasterReportRow = {
  projectName: string;
  host: string;
  homeStatus: number;
  robotsOk: boolean;
  botsOk: boolean;
  formStatus: string;
  pagespeedMobile?: number | null;
  pagespeedUrl?: string | null;
  publications?: { cur: number; prev?: number | null } | null;
  googleClicks?: { cur: number; prev?: number | null } | null;
  yandexClicks?: { cur: number; prev?: number | null } | null;
  leads?: { cur: number; prev?: number | null; label?: string } | null;
  summary28d?: {
    googleCur?: number | null;
    googlePrev?: number | null;
    yandexCur?: number | null;
    yandexPrev?: number | null;
  } | null;
};

export type MasterReport = {
  id: string;
  date: string;
  createdAt: string;
  period: string;
  prevPeriod?: string;
  source: "weekly" | "monthly" | "live";
  signals: string[];
  healthSummary: string;
  rows: MasterReportRow[];
  summary28dLabel?: string;
  passportDiffs?: string[];
};

export type AccountTab = "analytics" | "reports" | "audit" | "semantics" | "competitors" | "sitemap" | "collections" | "news" | "blog" | "profile" | "studio";

const API = "/api/account.php";

async function parseJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  let data: unknown = null;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(res.ok ? "Некорректный ответ сервера" : `Сервер кабинета недоступен (${res.status})`);
  }
  if (!res.ok) {
    const msg = (data as { error?: string } | null)?.error || `Ошибка запроса (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 15000): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } catch (err) {
    if ((err as Error)?.name === "AbortError") {
      throw new Error("Сервер кабинета не ответил вовремя. Попробуйте обновить страницу.");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function accGet<T>(action: string, params?: Record<string, string | number>): Promise<T> {
  const q = new URLSearchParams({ a: action });
  if (params) {
    for (const [k, v] of Object.entries(params)) q.set(k, String(v));
  }
  const res = await fetchWithTimeout(`${API}?${q.toString()}`, {
    method: "GET",
    credentials: "same-origin",
    headers: { Accept: "application/json" },
  });
  return parseJson<T>(res);
}

export async function accPost<T>(action: string, body: Record<string, unknown> = {}): Promise<T> {
  const res = await fetchWithTimeout(`${API}?a=${encodeURIComponent(action)}`, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });
  return parseJson<T>(res);
}

export async function accUploadAvatar(file: File): Promise<{ ok: boolean; avatar: number }> {
  const fd = new FormData();
  fd.append("file", file);
  const res = await fetch(`${API}?a=avatar`, {
    method: "POST",
    credentials: "same-origin",
    body: fd,
  });
  return parseJson<{ ok: boolean; avatar: number }>(res);
}

export function avatarUrl(user: AccountUser): string | null {
  return user.avatar > 0 ? `${API}?a=avatar&v=${user.avatar}` : null;
}

export function displayName(user: AccountUser): string {
  return user.name || user.tgName || (user.tgUsername ? `@${user.tgUsername}` : `Клиент #${user.id}`);
}

export function initials(user: AccountUser): string {
  const base = (user.name || user.tgName || user.tgUsername || "ЛК").trim();
  const parts = base.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return base.slice(0, 2).toUpperCase();
}

export const numFmt = new Intl.NumberFormat("ru-RU");
