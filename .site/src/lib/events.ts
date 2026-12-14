import fs from "node:fs";
import path from "node:path";
import { typograf } from "./typograf.mjs";

// Коллекция «Календарь IT- и маркетинг-мероприятий России и СНГ»: Library/Events/<slug>.md.
export const EVENT_CATEGORIES = [
  "IT и\u00A0разработка",
  "Маркетинг, SEO и\u00A0диджитал",
  "ИИ, данные и\u00A0продукты",
  "Хакатоны",
] as const;

export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export const EVENT_COUNTRIES = [
  "Россия",
  "Казахстан",
  "Беларусь",
  "Узбекистан",
  "Армения",
  "Онлайн / СНГ",
] as const;

export type EventCountry = (typeof EVENT_COUNTRIES)[number];

export const EVENT_FORMATS = ["Офлайн", "Гибрид", "Онлайн"] as const;
export type EventFormat = (typeof EVENT_FORMATS)[number];

export const MONTHS_RU = [
  { num: 1, name: "Январь", short: "Янв" },
  { num: 2, name: "Февраль", short: "Фев" },
  { num: 3, name: "Март", short: "Мар" },
  { num: 4, name: "Апрель", short: "Апр" },
  { num: 5, name: "Май", short: "Май" },
  { num: 6, name: "Июнь", short: "Июн" },
  { num: 7, name: "Июль", short: "Июл" },
  { num: 8, name: "Август", short: "Авг" },
  { num: 9, name: "Сентябрь", short: "Сен" },
  { num: 10, name: "Октябрь", short: "Окт" },
  { num: 11, name: "Ноябрь", short: "Ноя" },
  { num: 12, name: "Декабрь", short: "Дек" },
] as const;

export type TechEvent = {
  slug: string;
  name: string;
  title: string;
  seoTitle?: string;
  description: string;
  short: string;
  category: EventCategory;
  country: EventCountry;
  city: string;
  format: EventFormat;
  month: number; // 1..12
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  datesLabel: string;
  datePrecision: "exact" | "typical";
  price: string;
  isFree: boolean;
  scale: string;
  organizer: string;
  website: string;
  audience: string;
  prizePool?: string;
  topics: string[];
  date: string;
  updated?: string;
  related: string[];
  body: string;
  faq: { q: string; a: string }[];
};

const dir = path.join(process.cwd(), "../Library/Events");
const list = (s = "") => s.split(",").map((x) => x.trim()).filter(Boolean);
const norm = (s: string) => s.replace(/\u00a0/g, " ").trim();

function parseCategory(raw: string | undefined): EventCategory {
  if (raw) {
    const n = norm(raw);
    const match = EVENT_CATEGORIES.find((c) => norm(c) === n);
    if (match) return match;
  }
  return EVENT_CATEGORIES[0];
}

function parseCountry(raw: string | undefined): EventCountry {
  if (raw) {
    const n = norm(raw);
    const match = EVENT_COUNTRIES.find((c) => norm(c) === n);
    if (match) return match;
  }
  return EVENT_COUNTRIES[0];
}

function parseFormat(raw: string | undefined): EventFormat {
  if (raw) {
    const n = norm(raw);
    const match = EVENT_FORMATS.find((f) => norm(f) === n);
    if (match) return match;
  }
  return "Гибрид";
}

function parse(file: string): TechEvent | null {
  const raw = fs.readFileSync(path.join(dir, file), "utf8");
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) return null;
  const meta: Record<string, string> = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^"|"$/g, "");
  }
  const slug = file.replace(/\.md$/, "");
  const body = m[2].trim();
  const faqPart = body.split(/^## Частые вопросы\s*$/m)[1] ?? "";
  const faq = faqPart
    .split(/^### /m)
    .slice(1)
    .map((b) => {
      const [q, ...a] = b.split("\n");
      return { q: typograf(q.trim()), a: typograf(a.join(" ").replace(/\s+/g, " ").trim()) };
    })
    .filter((x) => x.q && x.a);

  const monthNum = Math.min(12, Math.max(1, Number.parseInt(meta.month ?? "1", 10) || 1));

  return {
    slug,
    name: typograf(meta.name ?? meta.title ?? slug),
    title: typograf(meta.title ?? slug),
    seoTitle: meta.seoTitle ? typograf(meta.seoTitle) : undefined,
    description: typograf(meta.description ?? ""),
    short: typograf(meta.short ?? ""),
    category: parseCategory(meta.category),
    country: parseCountry(meta.country),
    city: typograf(meta.city ?? "Онлайн"),
    format: parseFormat(meta.format),
    month: monthNum,
    startDate: meta.startDate ?? "2027-01-15",
    endDate: meta.endDate ?? meta.startDate ?? "2027-01-16",
    datesLabel: typograf(meta.datesLabel ?? ""),
    datePrecision: meta.datePrecision === "exact" ? "exact" : "typical",
    price: typograf(meta.price ?? "По\u00A0запросу"),
    isFree: meta.isFree === "true",
    scale: typograf(meta.scale ?? ""),
    organizer: typograf(meta.organizer ?? ""),
    website: meta.website ?? "",
    audience: typograf(meta.audience ?? ""),
    prizePool: meta.prizePool ? typograf(meta.prizePool) : undefined,
    topics: list(meta.topics).map((t) => typograf(t)),
    date: meta.date ?? "2026-12-14",
    updated: meta.updated || undefined,
    related: list(meta.related),
    body: body.split(/(```[\s\S]*?```)/).map((part) => (part.startsWith("```") ? part : typograf(part))).join(""),
    faq,
  };
}

let cache: TechEvent[] | null = null;

export function getEvents(): TechEvent[] {
  if (cache) return cache;
  if (!fs.existsSync(dir)) return (cache = []);
  return (cache = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".md") && !f.startsWith("_"))
    .map(parse)
    .filter((x): x is TechEvent => !!x)
    .sort((a, b) => a.month - b.month || a.startDate.localeCompare(b.startDate) || a.name.localeCompare(b.name, "ru")));
}

export const getEvent = (slug: string) => getEvents().find((e) => e.slug === slug);

export function eventHost(website: string): string {
  return website.replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, "");
}

export function monthName(month: number): string {
  return MONTHS_RU.find((m) => m.num === month)?.name ?? "Январь";
}

export function eventAttendanceMode(format: EventFormat): string {
  if (format === "Онлайн") return "https://schema.org/OnlineEventAttendanceMode";
  if (format === "Гибрид") return "https://schema.org/MixedEventAttendanceMode";
  return "https://schema.org/OfflineEventAttendanceMode";
}
