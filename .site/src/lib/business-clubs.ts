import fs from "node:fs";
import path from "node:path";
import { typograf } from "./typograf.mjs";

// Коллекция «Бизнес-клубы России и СНГ»: Library/BusinessClubs/<slug>.md.
export const CLUB_SEGMENTS = [
  "Федеральные и\u00A0премиальные",
  "Региональные клубы России",
  "Отраслевые, IT и\u00A0женские",
  "Бизнес-клубы СНГ",
] as const;

export type ClubSegment = (typeof CLUB_SEGMENTS)[number];

export const CLUB_COUNTRIES = [
  "Россия",
  "Казахстан",
  "Беларусь",
  "Узбекистан",
  "Армения",
  "Кыргызстан",
] as const;

export type ClubCountry = (typeof CLUB_COUNTRIES)[number];

export type BusinessClub = {
  slug: string;
  name: string;
  title: string;
  seoTitle?: string;
  description: string;
  short: string;
  country: ClubCountry;
  cities: string[];
  segment: ClubSegment;
  threshold: string;
  price: string;
  formats: string[];
  founded: string;
  founder: string;
  website: string;
  audience: string;
  date: string;
  updated?: string;
  related: string[];
  body: string;
  faq: { q: string; a: string }[];
  order: number;
};

export const CLUB_ORDER = [
  "atlanty",
  "equium",
  "club-500",
  "clubfirst",
  "reforma",
  "r2-club",
  "tvoya-opora",
  "delovar",
  "terra",
  "etalon-spb",
  "delovoy-peterburg",
  "kuba-club",
  "sochidelclub",
  "club-directors-nsk",
  "biznes-sreda-ekb",
  "opora-rossii",
  "angelsdeck",
  "mesto",
  "klub-stroitelei",
  "menedzherskoe-bratstvo",
  "pro-women",
  "woman-who-matters",
  "kit-kazakhstan",
  "titany-kazakhstan",
  "bizpride-kz",
  "probusiness-by",
  "ibc-minsk",
  "yard-uzbekistan",
  "mantashyants",
  "jia-kyrgyzstan",
];

const dir = path.join(process.cwd(), "../Library/BusinessClubs");
const list = (s = "") => s.split(",").map((x) => x.trim()).filter(Boolean);
const norm = (s: string) => s.replace(/\u00a0/g, " ").trim();

function parseSegment(raw: string | undefined): ClubSegment {
  if (raw) {
    const n = norm(raw);
    const match = CLUB_SEGMENTS.find((c) => norm(c) === n);
    if (match) return match;
  }
  return CLUB_SEGMENTS[0];
}

function parseCountry(raw: string | undefined): ClubCountry {
  if (raw) {
    const n = norm(raw);
    const match = CLUB_COUNTRIES.find((c) => norm(c) === n);
    if (match) return match;
  }
  return CLUB_COUNTRIES[0];
}

function parse(file: string): BusinessClub | null {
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
    country: parseCountry(meta.country),
    cities: list(meta.cities).map((c) => typograf(c)),
    segment: parseSegment(meta.segment),
    threshold: typograf(meta.threshold ?? "По\u00A0собеседованию"),
    price: typograf(meta.price ?? "По\u00A0запросу"),
    formats: list(meta.formats).map((f) => typograf(f)),
    founded: typograf(meta.founded ?? ""),
    founder: typograf(meta.founder ?? ""),
    website: meta.website ?? "",
    audience: typograf(meta.audience ?? ""),
    date: meta.date ?? "2026-12-08",
    updated: meta.updated || undefined,
    related: list(meta.related),
    body: body.split(/(```[\s\S]*?```)/).map((part) => (part.startsWith("```") ? part : typograf(part))).join(""),
    faq,
    order: CLUB_ORDER.indexOf(slug) < 0 ? 999 : CLUB_ORDER.indexOf(slug),
  };
}

let cache: BusinessClub[] | null = null;

export function getBusinessClubs(): BusinessClub[] {
  if (cache) return cache;
  if (!fs.existsSync(dir)) return (cache = []);
  return (cache = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .map(parse)
    .filter((x): x is BusinessClub => !!x)
    .sort((a, b) => a.order - b.order));
}

export const getBusinessClub = (slug: string) => getBusinessClubs().find((c) => c.slug === slug);

export function clubHost(website: string): string {
  return website.replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, "");
}
