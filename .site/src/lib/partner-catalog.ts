import fs from "node:fs";
import path from "node:path";
import { typograf } from "./typograf.mjs";

// Каталог партнёров: Library/Partners/<slug>.md. Один источник для /about и /partners/catalog/.
// Не путать с partner.ts — там расчёт вознаграждения партнёрской программы.
export const PARTNER_CATEGORIES = ["Дизайн", "Разработка", "Маркетинг", "AI и автоматизации", "Безопасность и QA"] as const;

export type PartnerCategory = (typeof PARTNER_CATEGORIES)[number];

export type Partner = {
  slug: string;
  name: string;
  role: string; // специализация так, как она опубликована на /about
  category: PartnerCategory;
  site?: string;
  telegram?: string;
  photo?: string;
  benefit?: string; // чем полезен клиенту
  projects: string[]; // slug кейсов из content/cases, где работали вместе
  date: string;
  updated?: string;
  order: number;
};

const dir = path.join(process.cwd(), "../Library/Partners");
const norm = (s: string) => s.replace(/ /g, " ").trim();
const list = (s = "") => s.split(",").map((x) => x.trim()).filter(Boolean);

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
  return {
    slug,
    name: typograf(meta.name),
    role: typograf(meta.role),
    category,
    site: meta.site || undefined,
    telegram: meta.telegram || undefined,
    photo: meta.photo || undefined,
    benefit: meta.benefit ? typograf(meta.benefit) : undefined,
    projects: list(meta.projects),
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

export const telegramHandle = (url: string) => `@${url.split("/").pop()}`;
export const siteHost = (url: string) => url.replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, "");
