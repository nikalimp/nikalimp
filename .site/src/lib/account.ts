// Типы, API-клиент и демо-данные личного кабинета /account/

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
  name: string | null;
  email: string | null;
  birthday: string | null;
  avatar: number;
  onboarding: OnboardingData | null;
  onboardedAt: string | null;
  createdAt: string;
};

export type AccessInfo = {
  webmaster?: string;
  gsc?: string;
};

export type SeoTotals = {
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
};

export type SeoSource = SeoTotals & {
  source: "yandex" | "google" | string;
  prev?: SeoTotals | null;
  daily?: { date: string; clicks: number; impressions: number }[];
  queries?: { query: string; clicks: number; impressions: number; position: number }[];
};

export type SeoReport = {
  host: string;
  fetchedAt: number;
  sources: SeoSource[];
};

export type CollectionPage = {
  title: string;
  url: string;
  impressions: number;
  clicks: number;
  leads: number;
};

export type CollectionGroup = {
  name: string;
  pages: CollectionPage[];
};

export type NewsItem = {
  date: string;
  title: string;
  status: "published" | "scheduled" | "draft";
  channel?: string;
  url?: string;
};

export type BlogItem = {
  date: string;
  title: string;
  url?: string;
  status: "published" | "writing" | "scheduled";
  impressions?: number;
  clicks?: number;
  leads?: number;
};

export type AccountSnapshot = {
  site: string;
  updatedAt: string;
  analytics?: SeoReport | null;
  collections?: CollectionGroup[];
  news?: NewsItem[];
  blog?: BlogItem[];
};

export type AuditRecord = {
  id: number;
  url: string;
  mode: "site" | "seo" | "geo";
  score: number;
  report: {
    counts?: Record<string, number>;
    top?: { title: string; detail: string; status: string }[];
    groups?: { title: string; score: number; pass: number; warn: number; fail: number }[];
  } | null;
  summary: string | null;
  created_at: string;
};

export type AccountTab =
  | "analytics"
  | "audit"
  | "geo"
  | "semantics"
  | "collections"
  | "news"
  | "blog"
  | "profile";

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

export async function accGet<T>(action: string): Promise<T> {
  const res = await fetch(`${API}?a=${encodeURIComponent(action)}`, {
    method: "GET",
    credentials: "same-origin",
    headers: { Accept: "application/json" },
  });
  return parseJson<T>(res);
}

export async function accPost<T>(action: string, body: Record<string, unknown> = {}): Promise<T> {
  const res = await fetch(`${API}?a=${encodeURIComponent(action)}`, {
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

// Демо-снимок на реальных разделах nikalimp.ru для пустых вкладок (с меткой «Пример»)
export const DEMO_SNAPSHOT: AccountSnapshot = {
  site: "nikalimp.ru",
  updatedAt: "2026-12-02T03:00:00Z",
  analytics: {
    host: "nikalimp.ru",
    fetchedAt: Date.parse("2026-12-02T03:00:00Z"),
    sources: [
      {
        source: "yandex",
        clicks: 1420,
        impressions: 34800,
        ctr: 0.0408,
        position: 7.8,
        prev: { clicks: 1120, impressions: 28900, ctr: 0.0387, position: 8.9 },
        daily: [
          { date: "2026-11-05", clicks: 38, impressions: 940 },
          { date: "2026-11-08", clicks: 44, impressions: 1080 },
          { date: "2026-11-11", clicks: 49, impressions: 1190 },
          { date: "2026-11-14", clicks: 46, impressions: 1150 },
          { date: "2026-11-17", clicks: 54, impressions: 1320 },
          { date: "2026-11-20", clicks: 58, impressions: 1410 },
          { date: "2026-11-23", clicks: 61, impressions: 1490 },
          { date: "2026-11-26", clicks: 66, impressions: 1580 },
          { date: "2026-11-29", clicks: 72, impressions: 1690 },
          { date: "2026-12-01", clicks: 76, impressions: 1740 },
        ],
        queries: [
          { query: "geo продвижение сайта", clicks: 184, impressions: 2420, position: 3.1 },
          { query: "генератор политики конфиденциальности", clicks: 162, impressions: 3150, position: 4.4 },
          { query: "бесплатный seo аудит сайта", clicks: 129, impressions: 2890, position: 5.2 },
          { query: "создание ai ready сайта", clicks: 94, impressions: 1180, position: 2.6 },
          { query: "дизайн системы примеры", clicks: 78, impressions: 1940, position: 6.8 },
        ],
      },
      {
        source: "google",
        clicks: 890,
        impressions: 21400,
        ctr: 0.0416,
        position: 9.2,
        prev: { clicks: 710, impressions: 17800, ctr: 0.0399, position: 10.4 },
        daily: [
          { date: "2026-11-05", clicks: 24, impressions: 620 },
          { date: "2026-11-08", clicks: 28, impressions: 690 },
          { date: "2026-11-11", clicks: 31, impressions: 740 },
          { date: "2026-11-14", clicks: 29, impressions: 710 },
          { date: "2026-11-17", clicks: 35, impressions: 820 },
          { date: "2026-11-20", clicks: 37, impressions: 870 },
          { date: "2026-11-23", clicks: 39, impressions: 910 },
          { date: "2026-11-26", clicks: 42, impressions: 960 },
          { date: "2026-11-29", clicks: 45, impressions: 1020 },
          { date: "2026-12-01", clicks: 47, impressions: 1050 },
        ],
        queries: [
          { query: "llms txt для сайта", clicks: 118, impressions: 1640, position: 3.8 },
          { query: "shadcn ui дизайн система", clicks: 96, impressions: 2210, position: 6.1 },
          { query: "geo оптимизация нейросети", clicks: 84, impressions: 1420, position: 4.5 },
          { query: "сбор семантики вордстат", clicks: 67, impressions: 1890, position: 7.4 },
        ],
      },
    ],
  },
  collections: [
    {
      name: "Инструменты и каталоги",
      pages: [
        { title: "Дизайн-системы", url: "/design-systems/", impressions: 4210, clicks: 312, leads: 5 },
        { title: "UI-библиотеки", url: "/ui-libraries/", impressions: 3680, clicks: 274, leads: 4 },
        { title: "Шрифты с кириллицей", url: "/fonts/", impressions: 2940, clicks: 218, leads: 2 },
        { title: "Примеры сайтов", url: "/sites/", impressions: 2510, clicks: 196, leads: 6 },
      ],
    },
    {
      name: "Бесплатные сервисы",
      pages: [
        { title: "Экспресс-аудит сайта", url: "/site-audit/", impressions: 3890, clicks: 410, leads: 14 },
        { title: "Сбор семантики", url: "/semantics/", impressions: 2740, clicks: 265, leads: 8 },
        { title: "Генератор политики 152-ФЗ", url: "/privacy-generator/", impressions: 5120, clicks: 498, leads: 9 },
      ],
    },
  ],
  news: [
    { date: "2026-12-02", title: "Запуск личного кабинета клиента на nikalimp.ru", status: "published", channel: "Сайт + Telegram" },
    { date: "2026-12-05", title: "Новые услуги: ИИ-агенты и Telegram Mini Apps", status: "scheduled", channel: "Сайт + Telegram" },
    { date: "2026-12-09", title: "Обновление каталога плагинов и MCP-серверов", status: "draft", channel: "Сайт" },
  ],
  blog: [
    { date: "2026-12-01", title: "Как попасть в ответы Алисы и ChatGPT: чеклист GEO", url: "/blog/", status: "published", impressions: 1840, clicks: 142, leads: 4 },
    { date: "2026-12-03", title: "Структура коммерческого сайта под SEO в 2026 году", status: "published", impressions: 1290, clicks: 98, leads: 3 },
    { date: "2026-12-06", title: "Разметка Schema.org для услуг и FAQ без ошибок", status: "writing" },
    { date: "2026-12-10", title: "Как считать заявки из органики и нейросетей", status: "scheduled" },
    { date: "2026-12-13", title: "Перенос сайта с Tilda на Next.js без потери позиций", status: "scheduled" },
    { date: "2026-12-17", title: "Программные коллекции страниц: кейс роста в 3 раза", status: "scheduled" },
  ],
};
