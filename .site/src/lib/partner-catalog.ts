import fs from "node:fs";
import path from "node:path";
import { typograf } from "./typograf.mjs";

// Каталог партнёров: Library/Partners/<slug>.md. Один источник для /about и /partners/catalog/.
// Не путать с partner.ts — там расчёт вознаграждения партнёрской программы.
export const PARTNER_CATEGORIES = ["Дизайн", "Разработка", "Маркетинг", "AI и автоматизации", "Безопасность и QA"] as const;

export type PartnerCategory = (typeof PARTNER_CATEGORIES)[number];

export type Fact = { text: string; source: string; url: string };

// Страница партнёра открыта для индексации, если подтверждено не меньше стольких фактов сверх имени и роли.
export const MIN_FACTS = 4;

export type Partner = {
  slug: string;
  name: string;
  role: string; // специализация так, как она опубликована на /about
  category: PartnerCategory;
  site?: string;
  telegram?: string;
  photo?: string;
  org?: string; // агентство, если связь подтверждена источником
  orgUrl?: string;
  description?: string; // уникальное описание для страницы партнёра
  benefit?: string; // чем полезен клиенту
  facts: Fact[]; // только подтверждённое, у каждого факта свой источник
  indexable: boolean; // достаточно фактов — страница в индексе и в карте сайта
  date: string;
  updated?: string;
  order: number;
};

const dir = path.join(process.cwd(), "../Library/Partners");
const norm = (s: string) => s.replace(/ /g, " ").trim();

// facts: "текст ~ название источника ~ ссылка | следующий факт ~ …"
function parseFacts(raw = ""): Fact[] {
  return raw.split(" | ").map((f) => f.split(" ~ ").map((x) => x.trim())).filter((a) => a.length === 3 && a[0]).map(([text, source, url]) => ({ text: typograf(text), source, url }));
}

function parse(file: string): Partner | null {
  const raw = fs.readFileSync(path.join(dir, file), "utf8");
  const m = raw.match(/^---\n([\s\S]*?)\n---/);
  if (!m) return null;
  const meta: Record<string, string> = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^"|"$/g, "");
  }
  const slug = file.replace(/\.md$/, "");
  const category = PARTNER_CATEGORIES.find((c) => norm(c) === norm(meta.category ?? ""));
  if (!meta.name || !meta.role || !category) throw new Error(`Library/Partners/${file}: нужны name, role и category из списка`);
  const facts = parseFacts(meta.facts);
  return {
    slug,
    name: typograf(meta.name),
    role: typograf(meta.role),
    category,
    site: meta.site || undefined,
    telegram: meta.telegram || undefined,
    photo: meta.photo || undefined,
    org: meta.org || undefined,
    orgUrl: meta.orgUrl || undefined,
    description: meta.description ? typograf(meta.description) : undefined,
    benefit: meta.benefit ? typograf(meta.benefit) : undefined,
    facts,
    indexable: facts.length >= MIN_FACTS,
    date: meta.date ?? "2026-12-25",
    updated: meta.updated || undefined,
    order: Number(meta.order) || 999,
  };
}

let cache: Partner[] | null = null;

export function getPartners(): Partner[] {
  if (cache) return cache;
  if (!fs.existsSync(dir)) return (cache = []);
  return (cache = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .map(parse)
    .filter((x): x is Partner => !!x)
    .sort((a, b) => a.order - b.order));
}

export const getPartner = (slug: string) => getPartners().find((p) => p.slug === slug);
export const partnerPath = (slug: string) => `/partners/catalog/${slug}/`;
export const telegramHandle = (url: string) => `@${url.split("/").pop()}`;
export const siteHost = (url: string) => url.replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, "");
