import fs from "node:fs";
import path from "node:path";
import { typograf } from "./typograf.mjs";
import type { LeadOfferId } from "./lead-offers";

// Коллекция «Рекомендации» (лайфхаки с пошаговыми инструкциями): Library/Recommendations/<slug>.md.
export const RECOMMENDATION_CATEGORIES = [
  "SEO и поиск",
  "GEO и нейросети",
  "Сайт и техника",
] as const;

export type RecommendationCategory = (typeof RECOMMENDATION_CATEGORIES)[number];

export type Recommendation = {
  slug: string;
  title: string;
  seoTitle?: string;
  description: string;
  short: string;
  category: RecommendationCategory;
  time: string;
  level: string;
  tools: string[];
  offer: LeadOfferId;
  date: string;
  updated?: string;
  source?: string;
  related: string[];
  body: string;
  faq: { q: string; a: string }[];
  order: number;
};

export const RECOMMENDATION_ORDER = [
  "new-page-ideas-from-gsc",
  "second-page-queries-to-top",
  "competitor-sitemap-gaps",
  "ctr-snippet-upgrade",
  "yandex-webmaster-sitemap-and-metrika",
  "brand-check-in-ai",
  "bing-webmaster-and-indexnow-for-chatgpt",
  "ai-bots-robots-txt-checklist",
  "llms-txt-in-10-minutes",
  "schema-org-for-services-and-faq",
  "faq-from-client-chats",
  "quick-mobile-speed-fix",
  "tilda-migration-301-redirects",
  "lead-form-and-metrika-goals-check",
  "find-broken-links-and-404",
];

const dir = path.join(process.cwd(), "../Library/Recommendations");
const list = (s = "") => s.split(",").map((x) => x.trim()).filter(Boolean);
const norm = (s: string) => s.replace(/\u00a0/g, " ").trim();

function parseCategory(raw: string | undefined): RecommendationCategory {
  if (raw) {
    const n = norm(raw);
    const match = RECOMMENDATION_CATEGORIES.find((c) => norm(c) === n);
    if (match) return match;
  }
  return RECOMMENDATION_CATEGORIES[0];
}

function parseOffer(raw: string | undefined): LeadOfferId {
  if (raw === "geo" || raw === "seo" || raw === "site" || raw === "content" || raw === "analytics") return raw;
  return "seo";
}

function parse(file: string): Recommendation | null {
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
    title: typograf(meta.title ?? slug),
    seoTitle: meta.seoTitle ? typograf(meta.seoTitle) : undefined,
    description: typograf(meta.description ?? ""),
    short: typograf(meta.short ?? ""),
    category: parseCategory(meta.category),
    time: typograf(meta.time ?? "5 минут"),
    level: typograf(meta.level ?? "Базовый"),
    tools: list(meta.tools),
    offer: parseOffer(meta.offer),
    date: meta.date ?? "2026-12-08",
    updated: meta.updated || undefined,
    source: meta.source ? typograf(meta.source) : undefined,
    related: list(meta.related),
    body: body.split(/(```[\s\S]*?```)/).map((part) => (part.startsWith("```") ? part : typograf(part))).join(""),
    faq,
    order: RECOMMENDATION_ORDER.indexOf(slug) < 0 ? 999 : RECOMMENDATION_ORDER.indexOf(slug),
  };
}

let cache: Recommendation[] | null = null;

export function getRecommendations(): Recommendation[] {
  if (cache) return cache;
  if (!fs.existsSync(dir)) return (cache = []);
  return (cache = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .map(parse)
    .filter((x): x is Recommendation => !!x)
    .sort((a, b) => a.order - b.order));
}

export const getRecommendation = (slug: string) => getRecommendations().find((r) => r.slug === slug);
