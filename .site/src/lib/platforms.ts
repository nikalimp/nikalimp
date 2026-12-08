import fs from "node:fs";
import path from "node:path";
import { typograf } from "./typograf.mjs";

// Коллекция «Внешние площадки и соцсети для SEO и дистрибуции»: Library/Platforms/<slug>.md.
export const PLATFORM_CATEGORIES = [
  "Статьи и блоги (РФ и СНГ)",
  "Соцсети и\u00A0микроблоги",
  "Видеоплатформы",
  "Знания, наука и\u00A0Global-блоги",
] as const;

export type PlatformCategory = (typeof PLATFORM_CATEGORIES)[number];

export const PLATFORM_FORMATS = [
  "Статья",
  "Пост",
  "Сториз",
  "Вертикальное видео",
  "Горизонтальное видео",
  "Научная публикация",
  "Энциклопедия",
] as const;

export type PlatformFormat = (typeof PLATFORM_FORMATS)[number];

export const PLATFORM_REGIONS = [
  "Россия",
  "СНГ",
  "Мир",
  "Нужен VPN в\u00A0РФ",
] as const;

export type PlatformRegion = (typeof PLATFORM_REGIONS)[number];

export type ContentPlatform = {
  slug: string;
  name: string;
  title: string;
  seoTitle?: string;
  description: string;
  short: string;
  category: PlatformCategory;
  formats: string[];
  regions: string[];
  seoValue: string;
  geoValue: string;
  linkType: string;
  autopost: string;
  website: string;
  date: string;
  updated?: string;
  related: string[];
  body: string;
  faq: { q: string; a: string }[];
  order: number;
};

export const PLATFORM_ORDER = [
  "telegram",
  "dzen",
  "habr",
  "vc-ru",
  "vk",
  "max",
  "tenchat",
  "pikabu",
  "workspace",
  "youtube",
  "vk-video",
  "rutube",
  "tiktok",
  "x-twitter",
  "threads",
  "instagram",
  "facebook",
  "linkedin",
  "reddit",
  "wikipedia",
  "zenodo",
  "medium",
  "dev-to",
  "hashnode",
  "substack",
  "quora",
];

const dir = path.join(process.cwd(), "../Library/Platforms");
const list = (s = "") => s.split(",").map((x) => x.trim()).filter(Boolean);
const norm = (s: string) => s.replace(/\u00a0/g, " ").trim();

function parseCategory(raw: string | undefined): PlatformCategory {
  if (raw) {
    const n = norm(raw);
    const match = PLATFORM_CATEGORIES.find((c) => norm(c) === n);
    if (match) return match;
  }
  return PLATFORM_CATEGORIES[0];
}

function parse(file: string): ContentPlatform | null {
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

  return {
    slug,
    name: typograf(meta.name ?? meta.title ?? slug),
    title: typograf(meta.title ?? slug),
    seoTitle: meta.seoTitle ? typograf(meta.seoTitle) : undefined,
    description: typograf(meta.description ?? ""),
    short: typograf(meta.short ?? ""),
    category: parseCategory(meta.category),
    formats: list(meta.formats).map((f) => typograf(f)),
    regions: list(meta.regions).map((r) => typograf(r)),
    seoValue: typograf(meta.seoValue ?? ""),
    geoValue: typograf(meta.geoValue ?? ""),
    linkType: typograf(meta.linkType ?? ""),
    autopost: typograf(meta.autopost ?? ""),
    website: meta.website ?? "",
    date: meta.date ?? "2026-12-08",
    updated: meta.updated || undefined,
    related: list(meta.related),
    body: body.split(/(```[\s\S]*?```)/).map((part) => (part.startsWith("```") ? part : typograf(part))).join(""),
    faq,
    order: PLATFORM_ORDER.indexOf(slug) < 0 ? 999 : PLATFORM_ORDER.indexOf(slug),
  };
}

let cache: ContentPlatform[] | null = null;

export function getPlatforms(): ContentPlatform[] {
  if (cache) return cache;
  if (!fs.existsSync(dir)) return (cache = []);
  return (cache = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .map(parse)
    .filter((x): x is ContentPlatform => !!x)
    .sort((a, b) => a.order - b.order));
}

export const getPlatform = (slug: string) => getPlatforms().find((p) => p.slug === slug);

export function platformHost(website: string): string {
  return website.replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, "");
}
