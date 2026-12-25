import fs from "node:fs";
import path from "node:path";
import { typograf } from "./typograf.mjs";

// Справочник «Блогеры и каналы»: Library/Bloggers/<slug>.md. Поля и правила данных — в Library/Bloggers/README.md.
export const BLOGGER_TOPICS = [
  "ИИ и нейросети",
  "IT-новости и технологии",
  "Разработка и дизайн",
  "Продукт и стартапы",
  "Бизнес и экономика",
  "Маркетинг и продажи",
] as const;

export type BloggerPlatform = {
  name: string;
  url: string;
  audience: string; // как на странице-источнике: «144 тыс. подписчиков»
  audienceNum: number;
  checked: string; // YYYY-MM-DD
  source: string; // страница, где видна цифра
};

export type Blogger = {
  slug: string;
  name: string;
  title: string;
  description: string;
  short: string;
  topics: string[];
  language: string;
  author: string;
  platforms: BloggerPlatform[];
  date: string;
  updated?: string;
  body: string;
  words: number;
  audienceTotal: number;
};

// Страница открыта для поиска только при тексте от 250 слов (стандарт §2 «Индексация»); короче — noindex и вне карты сайта.
export const BLOGGER_MIN_WORDS = 250;

const dir = path.join(process.cwd(), "../Library/Bloggers");
const list = (s = "", sep = ",") => s.split(sep).map((x) => x.trim()).filter(Boolean);
const norm = (s: string) => s.replace(/ /g, " ").trim();

// «83,3 тыс.» → 83300
function audienceNum(text: string): number {
  const m = text.match(/([\d\s]+(?:[.,]\d+)?)\s*(тыс|млн)?/i);
  if (!m) return 0;
  const n = parseFloat(m[1].replace(/\s/g, "").replace(",", "."));
  return Math.round(n * (m[2]?.toLowerCase() === "млн" ? 1e6 : m[2] ? 1e3 : 1));
}

function parsePlatform(raw: string): BloggerPlatform | null {
  const [name, url, audience, checked, source] = raw.split("|").map((x) => x.trim());
  if (!name || !/^https:\/\//.test(url ?? "")) return null;
  return { name, url, audience: audience ?? "", audienceNum: audienceNum(audience ?? ""), checked: checked ?? "", source: source ?? "" };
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
  const body = typograf(m[2].trim());
  const platforms = list(meta.platforms, ";").map(parsePlatform).filter((x): x is BloggerPlatform => !!x);
  if (!platforms.length) return null; // карточка без площадки со ссылкой не публикуется
  const topics = list(meta.topics).map((t) => BLOGGER_TOPICS.find((x) => norm(x) === norm(t))).filter((x): x is (typeof BLOGGER_TOPICS)[number] => !!x);
  return {
    slug: file.replace(/\.md$/, ""),
    name: typograf(meta.name ?? ""),
    title: typograf(meta.title ?? meta.name ?? ""),
    description: typograf(meta.description ?? ""),
    short: typograf(meta.short ?? ""),
    topics,
    language: meta.language || "Русский",
    author: typograf(meta.author ?? ""),
    platforms,
    date: meta.date ?? "2026-12-25",
    updated: meta.updated || undefined,
    body,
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
    .sort((a, b) => b.audienceTotal - a.audienceTotal));
}

export const getBlogger = (slug: string) => getBloggers().find((b) => b.slug === slug);
export const isBloggerIndexed = (b: Blogger) => b.words >= BLOGGER_MIN_WORDS;
export const getIndexedBloggers = () => getBloggers().filter(isBloggerIndexed);

/** Похожие: с общей темой, ближе по размеру аудитории. */
export function similarBloggers(b: Blogger, n = 4) {
  const score = (x: Blogger) => x.topics.filter((t) => b.topics.includes(t)).length;
  return getBloggers()
    .filter((x) => x.slug !== b.slug && score(x) > 0)
    .sort((a, z) => score(z) - score(a) || Math.abs(a.audienceTotal - b.audienceTotal) - Math.abs(z.audienceTotal - b.audienceTotal))
    .slice(0, n);
}

export const lastChecked = () => getBloggers().flatMap((b) => b.platforms.map((p) => p.checked)).sort().at(-1) ?? "";
