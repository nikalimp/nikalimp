import fs from "node:fs";
import path from "node:path";
import { typograf } from "./typograf.mjs";

// Справочник «Блогеры и каналы»: Library/Bloggers/<slug>.md. Поля и правила отбора — в Library/Bloggers/README.md.
export type BloggerKind = "ugc" | "channel";
export const KIND_LABEL: Record<BloggerKind, string> = { ugc: "UGC-авторы", channel: "Каналы для рекламы" };

export type BloggerPlatform = {
  name: string;
  url: string; // пусто — площадку называем без ссылки (Instagram: Meta признана в РФ экстремистской)
  audience: string; // как у источника: «144 тыс. подписчиков»
  audienceNum: number;
  checked: string; // YYYY-MM-DD
  source: string; // страница, где видна цифра
};

export type BloggerLink = { label: string; url: string; date: string };
export type ChannelStats = { n: number; from: string; to: string; median: number; topUrl: string; topDate: string; topViews: number };

export type Blogger = {
  slug: string;
  kind: BloggerKind;
  name: string;
  title: string;
  description: string;
  short: string;
  topics: string[];
  formats: string[];
  language: string;
  city: string;
  author: string;
  platforms: BloggerPlatform[];
  offer?: BloggerLink; // UGC: страница, где автор сам предлагает съёмку, и дата проверки
  price: string; // только то, что автор опубликовал сам
  brands: string[]; // только названия, которые автор опубликовал сам
  examples: BloggerLink[];
  stats?: ChannelStats;
  date: string;
  updated?: string;
  body: string;
  faq: { q: string; a: string }[];
  words: number;
  audienceTotal: number;
};

// Страница открыта для поиска, если на ней от 150 слов собственного текста (фактов): стандарт §2 требует 250 слов на странице целиком,
// остальное добавляют таблица фактов, блок исправления и похожие карточки. Короче — noindex и вне карты сайта.
export const BLOGGER_MIN_WORDS = 150;

const dir = path.join(process.cwd(), "../Library/Bloggers");
const list = (s = "", sep = ",") => s.split(sep).map((x) => x.trim()).filter(Boolean);
const nbsp = (s: string) => typograf(s);

// «83,3 тыс.» → 83300
function audienceNum(text: string): number {
  const m = text.match(/([\d\s]+(?:[.,]\d+)?)\s*(тыс|млн)?/i);
  if (!m) return 0;
  const n = parseFloat(m[1].replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? Math.round(n * (m[2]?.toLowerCase() === "млн" ? 1e6 : m[2] ? 1e3 : 1)) : 0;
}

function parsePlatform(raw: string): BloggerPlatform | null {
  const [name, url = "", audience = "", checked = "", source = ""] = raw.split("|").map((x) => x.trim());
  if (!name || (url && !/^https:\/\//.test(url))) return null;
  return { name, url, audience, audienceNum: audienceNum(audience), checked, source };
}

function parseLink(raw: string): BloggerLink | null {
  const [label, url = "", date = ""] = raw.split("|").map((x) => x.trim());
  return label && /^https:\/\//.test(url) ? { label: nbsp(label), url, date } : null;
}

function parseStats(raw: string | undefined): ChannelStats | undefined {
  if (!raw) return undefined;
  const [n, from, to, median, topUrl, topDate, topViews] = raw.split("|").map((x) => x.trim());
  return { n: +n, from, to, median: +median, topUrl, topDate, topViews: +topViews };
}

function parse(file: string): Blogger | null {
  const raw = fs.readFileSync(path.join(dir, file), "utf8");
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) return null;
  const meta: Record<string, string> = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^"|"$/g, "");
  }
  const kind: BloggerKind = meta.kind === "ugc" ? "ugc" : "channel";
  const platforms = list(meta.platforms, ";").map(parsePlatform).filter((x): x is BloggerPlatform => !!x);
  const offer = meta.offer ? parseLink(meta.offer) ?? undefined : undefined;
  // Карточка без площадки не публикуется. UGC-автор без ссылки на собственное предложение тоже (правило отбора, README).
  if (!platforms.length || (kind === "ugc" && !offer)) return null;
  const body = nbsp(m[2].trim());
  const faqPart = body.split(/^## Частые вопросы\s*$/m)[1] ?? "";
  const faq = faqPart
    .split(/^### /m)
    .slice(1)
    .map((b) => {
      const [q, ...a] = b.split("\n");
      return { q: q.trim(), a: a.join(" ").replace(/\s+/g, " ").trim() };
    })
    .filter((x) => x.q && x.a);
  return {
    slug: file.replace(/\.md$/, ""),
    kind,
    name: nbsp(meta.name ?? ""),
    title: nbsp(meta.title ?? meta.name ?? ""),
    description: nbsp(meta.description ?? ""),
    short: nbsp(meta.short ?? ""),
    topics: list(meta.topics).map(nbsp),
    formats: list(meta.formats).map(nbsp),
    language: meta.language || "Русский",
    city: nbsp(meta.city ?? ""),
    author: nbsp(meta.author ?? ""),
    platforms,
    offer,
    price: nbsp(meta.price ?? ""),
    brands: list(meta.brands).map(nbsp),
    examples: list(meta.examples, ";").map(parseLink).filter((x): x is BloggerLink => !!x),
    stats: parseStats(meta.stats),
    date: meta.date ?? "2026-12-25",
    updated: meta.updated || undefined,
    body,
    faq,
    words: body.split(/\s+/).length,
    audienceTotal: platforms.reduce((s, p) => s + p.audienceNum, 0),
  };
}

let cache: Blogger[] | null = null;
export function getBloggers(): Blogger[] {
  if (cache) return cache;
  if (!fs.existsSync(dir)) return (cache = []);
  return (cache = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".md") && f !== "README.md")
    .map(parse)
    .filter((x): x is Blogger => !!x)
    // UGC-авторы — главный раздел, идут первыми; внутри раздела — по размеру аудитории, у кого цифры нет — по алфавиту
    .sort((a, b) => (a.kind === b.kind ? b.audienceTotal - a.audienceTotal || a.name.localeCompare(b.name, "ru") : a.kind === "ugc" ? -1 : 1)));
}

export const getBlogger = (slug: string) => getBloggers().find((b) => b.slug === slug);
export const isBloggerIndexed = (b: Blogger) => b.words >= BLOGGER_MIN_WORDS;
export const getIndexedBloggers = () => getBloggers().filter(isBloggerIndexed);

/** Похожие: того же типа, с общей темой. */
export function similarBloggers(b: Blogger, n = 4) {
  const score = (x: Blogger) => x.topics.filter((t) => b.topics.includes(t)).length;
  return getBloggers()
    .filter((x) => x.slug !== b.slug && x.kind === b.kind)
    .sort((a, z) => score(z) - score(a) || a.name.localeCompare(z.name, "ru"))
    .slice(0, n);
}

export const lastChecked = () =>
  getBloggers().flatMap((b) => [...b.platforms.map((p) => p.checked), b.offer?.date ?? ""]).sort().at(-1) ?? "";
