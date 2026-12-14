// Антислоп-проверка коллекций против Google Scaled Content Abuse и ИИ-штампов.
// Запуск вручную: node scripts/anti-slop.mjs [папка_в_Library]
// Также вызывается из scripts/check.local.mjs при npm run check.
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const LIB = path.join(ROOT, "..", "Library");

// Единый антиИИ стоп-лист из регламента контент-завода (references/voice.md)
const AI_PHRASES = [
  /в\s+современном\s+мире/i,
  /в\s+эпоху\s+[а-яё]+/i,
  /давайте\s+(?:разбер[её]мся|рассмотрим)/i,
  /погрузимся\s+в/i,
  /не\s+секрет,\s*что/i,
  /(?:важно|стоит|следует)\s+отметить/i,
  /играет\s+ключевую\s+роль/i,
  /неотъемлем(?:ая|ой|ую)\s+част/i,
  /в\s+заключение\b/i,
  /подводя\s+итог/i,
  /таким\s+образом,/i,
  /раскрыть\s+потенциал/i,
  /открывает\s+новые\s+возможности/i,
  /широкий\s+спектр/i,
  /в\s+мире,\s*где/i,
  /революционн(?:ый|ая|ое|ые)/i,
  /на\s+новый\s+уровень/i,
  /идеальн(?:ое|ый)\s+решени/i,
  /мощный\s+инструмент/i,
  /в\s+этой\s+статье\s+мы/i,
  /надеюсь,\s*статья\s+была\s+полезной/i,
  /уникальн(?:ая|ой|ую)\s+экосистем/i,
  /комплексный\s+подход/i,
  /динамично\s+развивающ/i,
  /эксперты\s+считают/i,
  /исследования\s+показывают/i,
  /почему\?\s*потому\s+что/i,
  /ответ\s+прост:/i,
];

const NOT_ONLY_RE = /не\s+(?:просто|только)\s+[^.!?\n]{2,80}(?:,\s*но\s+и|,\s*а\s+)/gi;

function stripFrontmatter(raw) {
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  return m ? m[2] : raw;
}

function toPlain(md) {
  return md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/^\|.*\|$/gm, " ") // таблицы проверяем отдельно, чтобы шапки таблиц не давали ложных дублей
    .replace(/^#{1,6}\s+.*$/gm, " ") // заголовки секций не считаем в шинглы основного текста
    .replace(/\[([^\]]+)]\([^)]*\)/g, "$1")
    .replace(/[*_`>#]/g, " ")
    .replace(/\u00A0/g, " ")
    .replace(/\u2060/g, "");
}

function wordsOf(text) {
  return (text.toLowerCase().match(/[a-zа-яё0-9]+/gi) ?? []).filter((w) => w.length > 1);
}

function shingles(words, n = 3) {
  const set = new Set();
  for (let i = 0; i <= words.length - n; i++) {
    set.add(`${words[i]} ${words[i + 1]} ${words[i + 2]}`);
  }
  return set;
}

function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  const [small, big] = a.size <= b.size ? [a, b] : [b, a];
  for (const x of small) if (big.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}

function paragraphOpenings(md) {
  return md
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p && !p.startsWith("#") && !p.startsWith("|") && !p.startsWith("-") && !p.startsWith("```"))
    .map((p) => wordsOf(p).slice(0, 4).join(" "))
    .filter((s) => s.split(" ").length === 4);
}

export function checkCollection(dirName, { failSim = 0.4, warnSim = 0.25, minFacts = 2 } = {}) {
  const dir = path.join(LIB, dirName);
  if (!fs.existsSync(dir)) return { dirName, files: 0, errors: [], warnings: [], maxSim: 0 };

  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".md") && !f.startsWith("_")).sort();
  const docs = [];
  const errors = [];
  const warnings = [];
  const openingCounts = new Map();

  for (const file of files) {
    const raw = fs.readFileSync(path.join(dir, file), "utf8");
    const body = stripFrontmatter(raw);
    const plain = toPlain(body);
    const words = wordsOf(plain);

    // 1. Стоп-лист ИИ-фраз
    for (const re of AI_PHRASES) {
      const m = body.match(re);
      if (m) errors.push(`${dirName}/${file}: ИИ-штамп «${m[0]}»`);
    }

    // 2. Конструкция «не только X, но и Y» чаще 1 раза
    const notOnly = [...body.matchAll(NOT_ONLY_RE)];
    if (notOnly.length > 1) {
      warnings.push(`${dirName}/${file}: конструкция «не только/не просто…» встречается ${notOnly.length} раза`);
    }

    // 3. Восклицательные знаки в справочном тексте
    const exclam = (plain.match(/!/g) ?? []).length;
    if (exclam > 1) warnings.push(`${dirName}/${file}: ${exclam} восклицательных знаков`);

    // 4. Плотность фактов (числа, годы, суммы, домены)
    const facts = new Set([
      ...(raw.match(/\b\d[\d\s–-]*\s?(?:₽|%|млн|млрд|тыс|лет|год|дней|человек|городов|регионов|минут)\b/gi) ?? []),
      ...(raw.match(/\b(?:19|20)\d{2}\b/g) ?? []),
      ...(raw.match(/https?:\/\/[^\s)]+/g) ?? []),
    ]);
    if (facts.size < minFacts) {
      warnings.push(`${dirName}/${file}: мало проверяемых фактов/цифр (${facts.size}, минимум ${minFacts})`);
    }

    // 5. Зачины абзацев
    for (const op of new Set(paragraphOpenings(body))) {
      openingCounts.set(op, (openingCounts.get(op) ?? 0) + 1);
    }

    docs.push({ file, shingles: shingles(words, 3) });
  }

  // 6. Попарная похожесть карточек (Scaled Content Abuse)
  let maxSim = 0;
  let maxPair = "";
  for (let i = 0; i < docs.length; i++) {
    for (let j = i + 1; j < docs.length; j++) {
      const sim = jaccard(docs[i].shingles, docs[j].shingles);
      if (sim > maxSim) {
        maxSim = sim;
        maxPair = `${docs[i].file} ↔ ${docs[j].file}`;
      }
      if (sim >= failSim) {
        errors.push(`${dirName}: высокая схожесть (${Math.round(sim * 100)}%) у ${docs[i].file} и ${docs[j].file}`);
      } else if (sim >= warnSim) {
        warnings.push(`${dirName}: заметная схожесть (${Math.round(sim * 100)}%) у ${docs[i].file} и ${docs[j].file}`);
      }
    }
  }

  // 7. Шаблонные зачины абзацев на >= 35% страниц коллекции (минимум 4 файла)
  if (files.length >= 6) {
    const threshold = Math.max(4, Math.ceil(files.length * 0.35));
    for (const [op, cnt] of openingCounts) {
      if (cnt >= threshold) {
        warnings.push(`${dirName}: шаблонный зачин абзаца «${op}…» повторяется в ${cnt} из ${files.length} файлов`);
      }
    }
  }

  return { dirName, files: files.length, errors, warnings, maxSim, maxPair };
}

export const STRICT_COLLECTIONS = ["BusinessClubs", "Platforms", "Recommendations", "Events"];

export function runAntiSlop(collections = STRICT_COLLECTIONS) {
  return collections.map((c) => checkCollection(c));
}

// Запуск напрямую из CLI
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const targets = args.length ? args : STRICT_COLLECTIONS;
  const results = runAntiSlop(targets);
  let hasErr = false;
  for (const r of results) {
    console.log(`\n[${r.dirName}] проверено файлов: ${r.files}, макс. схожесть: ${Math.round(r.maxSim * 100)}%${r.maxPair ? ` (${r.maxPair})` : ""}`);
    for (const e of r.errors) {
      hasErr = true;
      console.log(`  ✗ ${e}`);
    }
    for (const w of r.warnings) {
      console.log(`  ⚠ ${w}`);
    }
    if (!r.errors.length && !r.warnings.length) {
      console.log("  ✓ Антислоп: чисто");
    }
  }
  process.exit(hasErr ? 1 : 0);
}
