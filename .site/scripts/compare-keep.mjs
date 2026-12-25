// Белый список страниц сравнения /tools/compare/<a>-vs-<b>/ (обновлён 25.12.2026, exp-010).
// Оставляем только востребованный топ (до MAX_PAIRS сильных пар) по свежим выгрузкам в specs/reports:
//   • Search Console, pages90: от MIN_IMPRESSIONS показов за 90 дней или от MIN_CLICKS кликов;
//   • Метрика, landing90: от MIN_VISITS визитов со входом на страницу.
// При превышении MAX_PAIRS оставляем пары с наибольшим весом (визиты, клики, показы).
// Пары, для которых стоит явный 301 в public/.htaccess, исключаются автоматически.
// Запуск: npm run compare:keep (после свежей выгрузки gsc/yandex). Результат — src/lib/compare-keep.json.
import fs from "node:fs";
import path from "node:path";

const MIN_IMPRESSIONS = 30;
const MIN_CLICKS = 2;
const MIN_VISITS = 1;
const MAX_PAIRS = 150;

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const reports = path.join(root, "specs/reports");
const htaccessFile = path.join(root, "public/.htaccess");
const outFile = path.join(root, "src/lib/compare-keep.json");

const latest = (dir) => {
  const files = fs.readdirSync(path.join(reports, dir)).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
  if (!files.length) throw new Error(`Нет выгрузок в specs/reports/${dir}`);
  return path.join(reports, dir, files.at(-1));
};
const slugOf = (url) => url.match(/\/tools\/compare\/([^/?#]+)\/?/)?.[1];

const redirected = new Set();
if (fs.existsSync(htaccessFile)) {
  const ht = fs.readFileSync(htaccessFile, "utf8");
  for (const m of ht.matchAll(/RedirectMatch\s+301\s+\^\/tools\/compare\/([^/]+)\/\?/g)) redirected.add(m[1]);
}

const stats = new Map();
const gscFile = latest("gsc");
const gsc = JSON.parse(fs.readFileSync(gscFile, "utf8"));
for (const p of gsc.pages90 ?? []) {
  const slug = slugOf(p.page);
  if (!slug || redirected.has(slug)) continue;
  const cur = stats.get(slug) ?? { slug, impressions: 0, clicks: 0, visits: 0 };
  cur.impressions += p.impressions ?? 0;
  cur.clicks += p.clicks ?? 0;
  stats.set(slug, cur);
}

const yaFile = latest("yandex");
const ya = JSON.parse(fs.readFileSync(yaFile, "utf8"));
for (const row of ya.metrika?.landing90?.rows ?? []) {
  const slug = slugOf(row.key ?? "");
  if (!slug || redirected.has(slug)) continue;
  const cur = stats.get(slug) ?? { slug, impressions: 0, clicks: 0, visits: 0 };
  cur.visits += row.values?.[0] ?? 0;
  stats.set(slug, cur);
}

const prev = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, "utf8")) : { slugs: [] };
const slugs = [...stats.values()]
  .filter((x) => x.impressions >= MIN_IMPRESSIONS || x.clicks >= MIN_CLICKS || x.visits >= MIN_VISITS)
  .sort((a, b) => (b.visits * 200 + b.clicks * 100 + b.impressions) - (a.visits * 200 + a.clicks * 100 + a.impressions) || a.slug.localeCompare(b.slug))
  .slice(0, MAX_PAIRS)
  .map((x) => x.slug)
  .sort();

fs.writeFileSync(
  outFile,
  JSON.stringify(
    {
      _: "Белый список /tools/compare/. Собирает scripts/compare-keep.mjs из specs/reports; руками не править.",
      updated: new Date().toISOString().slice(0, 10),
      sources: [path.relative(root, gscFile), path.relative(root, yaFile)],
      rule: `Топ до ${MAX_PAIRS} пар — GSC 90 дней: от ${MIN_IMPRESSIONS} показов или от ${MIN_CLICKS} кликов; Метрика 90 дней: от ${MIN_VISITS} визита`,
      slugs,
    },
    null,
    2,
  ) + "\n",
);
console.log(`compare-keep: ${slugs.length} пар (было ${prev.slugs.length}) → ${path.relative(root, outFile)}`);
