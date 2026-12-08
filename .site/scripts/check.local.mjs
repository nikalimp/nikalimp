// Проектные настройки npm run check для nikalimp.ru (scripts/check.mjs — копия из стартера, его не правим).
// Юридические тексты собраны генератором и переносятся дословно — Главред их не оценивает.
import fs from "node:fs";
// База стартапов: слоганы пишут сами команды на Product Radar, мы их не редактируем — Главред их не оценивает.
const startups = (() => { try { return JSON.parse(fs.readFileSync(new URL("../../Library/Startups/startups.json", import.meta.url), "utf8")); } catch { return { categories: [] }; } })();
export const glavredSkip = ["/privacy-policy/", "/consent/", "/terms/", "/startups/", ...startups.categories.map((c) => `/startups/c/${c.slug}/`)];
// Согласие на обработку ПДн — короткий юридический документ, добивать объём нельзя.
// Бэклог состоит из актуальных идей и формы. Размер списка зависит от числа этих идей.
export const thinOk = ["/consent/", "/backlog/"];
// Крошки на первом уровне адреса — только там, где у страницы двойная вложенность (решение Ника 23.10.2026)
export const crumbsOk = ["/semantics/"];

// Раздел 8: антислоп-проверка новых коллекций против Google Scaled Content Abuse и ИИ-штампов
import { runAntiSlop } from "./anti-slop.mjs";

export default async ({ fail, ok, warn }) => {
  const results = runAntiSlop();
  let totalErrors = 0;
  let totalWarnings = 0;
  for (const r of results) {
    for (const e of r.errors) {
      totalErrors++;
      fail(`Антислоп: ${e}`);
    }
    for (const w of r.warnings) {
      totalWarnings++;
      warn(`Антислоп: ${w}`);
    }
  }
  if (!totalErrors) {
    const summary = results.map((r) => `${r.dirName} (${r.files} стр., макс. схожесть ${Math.round(r.maxSim * 100)}%)`).join(", ");
    ok(`Антислоп: ${summary}${totalWarnings ? ` — ${totalWarnings} предупреждений` : ""}`);
  }
};
