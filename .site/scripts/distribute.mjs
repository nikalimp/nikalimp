#!/usr/bin/env node
/**
 * Еженедельная дистрибуция лучших статей nikalimp.ru на внешние площадки.
 *
 * Команды:
 *   node .site/scripts/distribute.mjs pick [--min-age-days 3] [--metrics-file path.json] [--limit 5]
 *   node .site/scripts/distribute.mjs publish-devto --slug <slug> --file <path.md> [--tags a,b,c] [--dry-run]
 *   node .site/scripts/distribute.mjs publish-hashnode --slug <slug> --file <path.md> [--tags a,b,c] [--dry-run]
 *   node .site/scripts/distribute.mjs record --slug <slug> --platform <id> --url <url> [--title "..."]
 *   node .site/scripts/distribute.mjs status
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_DIR = path.resolve(__dirname, "..");
const FACTORY_DIR = path.join(SITE_DIR, "content", "factory");
const BLOG_DIR = path.join(SITE_DIR, "content", "blog");
const PLAN_PATH = path.join(FACTORY_DIR, "plan.md");
const DISTRIBUTIONS_PATH = path.join(FACTORY_DIR, "distributions.json");
const FACTORY_ENV_PATH = path.join(FACTORY_DIR, ".env");
const NIKITOS_DIST_LOG = "/Users/nikitaalimpiev/Desktop/NikitOS/Business/1. Traffic/Leadgen/distribution.jsonl";
const SITE_ORIGIN = "https://nikalimp.ru";

const DEFAULT_PLATFORMS = {
  vc: { label: "VC.ru", mode: "browser", lang: "ru", url: "https://vc.ru" },
  dzen: { label: "Дзен", mode: "browser", lang: "ru", url: "https://dzen.ru" },
  habr: { label: "Хабр", mode: "browser", lang: "ru", url: "https://habr.com" },
  tenchat: { label: "TenChat", mode: "browser", lang: "ru", url: "https://tenchat.ru" },
  teletype: { label: "Teletype", mode: "browser", lang: "ru", url: "https://teletype.in" },
  linkedin: { label: "LinkedIn", mode: "browser", lang: "ru", url: "https://www.linkedin.com" },
  devto: { label: "Dev.to", mode: "api", lang: "en", url: "https://dev.to" },
  hashnode: { label: "Hashnode", mode: "api", lang: "en", url: "https://hashnode.com" },
};

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        args[key] = true;
      } else {
        args[key] = next;
        i++;
      }
    } else {
      args._.push(token);
    }
  }
  return args;
}

function loadEnvFile(filePath) {
  const env = {};
  if (!fs.existsSync(filePath)) return env;
  const raw = fs.readFileSync(filePath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const k = trimmed.slice(0, eq).trim();
    let v = trimmed.slice(eq + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    env[k] = v;
  }
  return env;
}

function getSecret(name) {
  if (process.env[name]) return process.env[name];
  const fileEnv = loadEnvFile(FACTORY_ENV_PATH);
  return fileEnv[name] || "";
}

function loadDistributions() {
  if (!fs.existsSync(DISTRIBUTIONS_PATH)) {
    return {
      version: 1,
      updatedAt: new Date().toISOString(),
      platforms: { ...DEFAULT_PLATFORMS },
      posts: {},
    };
  }
  const data = JSON.parse(fs.readFileSync(DISTRIBUTIONS_PATH, "utf8"));
  data.platforms = { ...DEFAULT_PLATFORMS, ...(data.platforms || {}) };
  data.posts = data.posts || {};
  return data;
}

function saveDistributions(data) {
  data.updatedAt = new Date().toISOString();
  fs.mkdirSync(path.dirname(DISTRIBUTIONS_PATH), { recursive: true });
  fs.writeFileSync(DISTRIBUTIONS_PATH, JSON.stringify(data, null, 2) + "\n", "utf8");
}

function appendNikitosLog(entry) {
  try {
    const dir = path.dirname(NIKITOS_DIST_LOG);
    if (!fs.existsSync(dir)) return;
    fs.appendFileSync(NIKITOS_DIST_LOG, JSON.stringify(entry) + "\n", "utf8");
  } catch {
    // Non-fatal if NikitOS directory is unavailable (e.g. CI)
  }
}

function splitMarkdownRow(line) {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  const cells = [];
  let cur = "";
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === "\\" && trimmed[i + 1] === "|") {
      cur += "|";
      i++;
    } else if (ch === "|") {
      cells.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function parseNum(raw) {
  if (!raw) return 0;
  const cleaned = String(raw).replace(/\s+/g, "").replace(",", ".").trim();
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function parsePlan() {
  if (!fs.existsSync(PLAN_PATH)) return [];
  const raw = fs.readFileSync(PLAN_PATH, "utf8");
  const start = raw.indexOf("<!-- plan:start -->");
  const end = raw.indexOf("<!-- plan:end -->");
  if (start === -1 || end === -1 || end <= start) return [];

  const lines = raw
    .slice(start, end)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.startsWith("|"));

  if (lines.length < 3) return [];

  const rows = [];
  for (const line of lines.slice(2)) {
    const cols = splitMarkdownRow(line);
    if (cols.length < 7) continue;
    const date = cols[0];
    const status = (cols[1] || "").trim().toLowerCase();
    const role = cols[3] || "";
    const cluster = cols[4] || cols[2] || "";
    const title = cols[5] || "";
    const slug = cols[6] || "";
    const mainQuery = cols[7] || "";
    const service = cols[10] || "";
    const visits7d = parseNum(cols[13]);
    const impressions = parseNum(cols[14]);
    const clicks = parseNum(cols[15]);
    const position = parseNum(cols[16]);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !slug) continue;
    rows.push({
      date,
      status,
      role,
      cluster,
      title,
      slug,
      mainQuery,
      service,
      visits7d,
      impressions,
      clicks,
      position,
    });
  }
  return rows;
}

function loadMetricsOverrides(metricsFile) {
  if (!metricsFile || !fs.existsSync(metricsFile)) return new Map();
  const raw = JSON.parse(fs.readFileSync(metricsFile, "utf8"));
  const map = new Map();
  const addEntry = (urlOrSlug, m) => {
    if (!urlOrSlug || !m) return;
    const match = String(urlOrSlug).match(/\/blog\/([^/?#]+)/);
    const slug = match ? match[1] : String(urlOrSlug).replace(/^\/+|\/+$/g, "");
    if (!slug) return;
    const prev = map.get(slug) || { impressions: 0, clicks: 0, visits: 0 };
    map.set(slug, {
      impressions: Math.max(prev.impressions, parseNum(m.impressions)),
      clicks: Math.max(prev.clicks, parseNum(m.clicks)),
      visits: Math.max(prev.visits, parseNum(m.visits || m.visits7d)),
    });
  };
  if (Array.isArray(raw)) {
    for (const item of raw) addEntry(item.slug || item.url || item.page, item);
  } else if (raw && typeof raw === "object") {
    for (const [k, v] of Object.entries(raw)) addEntry(k, v);
  }
  return map;
}

function parseMarkdownFile(filePath) {
  const raw = fs.readFileSync(filePath, "utf8");
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) return { meta: {}, body: raw.trim() };
  const meta = {};
  for (const line of match[1].split(/\r?\n/)) {
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    let val = line.slice(idx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    meta[key] = val;
  }
  return { meta, body: match[2].trim() };
}

function recordPublication({ slug, platform, url, title }) {
  if (!slug || !platform || !url) {
    throw new Error("Укажите --slug, --platform и --url");
  }
  if (!/^https?:\/\//i.test(url)) {
    throw new Error(`Некорректный URL: ${url}`);
  }
  const data = loadDistributions();
  const key = platform.toLowerCase();
  const platformInfo = data.platforms[key] || { label: platform };
  const publishedAt = new Date().toISOString().slice(0, 10);

  const list = Array.isArray(data.posts[slug]) ? data.posts[slug] : [];
  const nextItem = {
    platform: key,
    label: platformInfo.label,
    url,
    publishedAt,
    ...(title ? { title } : {}),
  };

  const existingIdx = list.findIndex((item) => item.platform === key);
  if (existingIdx >= 0) {
    list[existingIdx] = nextItem;
  } else {
    list.push(nextItem);
  }
  data.posts[slug] = list;
  saveDistributions(data);

  appendNikitosLog({
    date: new Date().toISOString(),
    slug,
    platform: key,
    label: platformInfo.label,
    url,
    title: title || "",
    status: "published",
  });

  return nextItem;
}

function cmdPick(args) {
  const minAgeDays = parseNum(args["min-age-days"] ?? 3);
  const limit = Math.max(1, parseNum(args.limit ?? 5));
  const overrides = loadMetricsOverrides(args["metrics-file"]);
  const dist = loadDistributions();
  const allPlatformIds = Object.keys(dist.platforms);
  const nowMs = Date.now();
  const minAgeMs = minAgeDays * 86400 * 1000;

  const rows = parsePlan();
  const candidates = [];

  for (const row of rows) {
    if (row.status !== "published") continue;
    const blogFile = path.join(BLOG_DIR, `${row.slug}.md`);
    if (!fs.existsSync(blogFile)) continue;

    const pubMs = Date.parse(`${row.date}T00:00:00Z`);
    if (!Number.isFinite(pubMs) || nowMs - pubMs < minAgeMs) continue;

    const existing = Array.isArray(dist.posts[row.slug]) ? dist.posts[row.slug] : [];
    const publishedPlatforms = existing.map((e) => e.platform);
    const missingPlatforms = allPlatformIds.filter((p) => !publishedPlatforms.includes(p));
    if (missingPlatforms.length === 0) continue;

    const ov = overrides.get(row.slug);
    const impressions = Math.max(row.impressions, ov?.impressions || 0);
    const clicks = Math.max(row.clicks, ov?.clicks || 0);
    const visits = Math.max(row.visits7d, ov?.visits || 0);

    // Клики (переходы) имеют главный вес, затем показы и визиты
    const score = clicks * 20 + impressions + visits * 10;

    candidates.push({
      slug: row.slug,
      title: row.title,
      date: row.date,
      url: `${SITE_ORIGIN}/blog/${row.slug}/`,
      file: blogFile,
      role: row.role,
      cluster: row.cluster,
      mainQuery: row.mainQuery,
      impressions,
      clicks,
      visits7d: visits,
      position: row.position || null,
      score,
      alreadyDistributedCount: publishedPlatforms.length,
      publishedPlatforms,
      missingPlatforms,
    });
  }

  // Сначала статьи, которые ещё никуда не уходили (0 публикаций), затем по убыванию score
  candidates.sort((a, b) => {
    if (a.alreadyDistributedCount === 0 && b.alreadyDistributedCount > 0) return -1;
    if (b.alreadyDistributedCount === 0 && a.alreadyDistributedCount > 0) return 1;
    return b.score - a.score || b.date.localeCompare(a.date);
  });

  const top = candidates.slice(0, limit);
  console.log(
    JSON.stringify(
      {
        ok: true,
        minAgeDays,
        totalEligible: candidates.length,
        winner: top[0] || null,
        candidates: top,
      },
      null,
      2,
    ),
  );
}

async function cmdPublishDevto(args) {
  const slug = args.slug;
  const file = args.file;
  const dryRun = Boolean(args["dry-run"]);
  if (!slug || !file) throw new Error("Укажите --slug и --file");

  const { meta, body } = parseMarkdownFile(file);
  const title = args.title || meta.title;
  if (!title) throw new Error("Не найден заголовок (title во frontmatter или --title)");

  const rawTags = String(args.tags || meta.tags || "webdev,seo,ai,productivity")
    .split(",")
    .map((t) => t.toLowerCase().replace(/[^a-z0-9]/g, ""))
    .filter(Boolean)
    .slice(0, 4);

  const canonicalUrl = `${SITE_ORIGIN}/blog/${slug}/`;
  const coverImage = meta.cover
    ? meta.cover.startsWith("http")
      ? meta.cover
      : `${SITE_ORIGIN}${meta.cover}`
    : `${SITE_ORIGIN}/blog/${slug}/cover.jpg`;

  const payload = {
    article: {
      title,
      published: true,
      body_markdown: body,
      canonical_url: canonicalUrl,
      tags: rawTags,
      main_image: coverImage,
      ...(meta.description ? { description: meta.description } : {}),
    },
  };

  if (dryRun) {
    console.log(JSON.stringify({ ok: true, dryRun: true, platform: "devto", payload }, null, 2));
    return;
  }

  const apiKey = getSecret("DEVTO_API_KEY");
  if (!apiKey) {
    throw new Error(`Не задан DEVTO_API_KEY (добавьте в ${FACTORY_ENV_PATH})`);
  }

  const res = await fetch("https://dev.to/api/articles", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-key": apiKey,
      Accept: "application/vnd.forem.api-v1+json",
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.url) {
    throw new Error(`Dev.to API error (${res.status}): ${JSON.stringify(data)}`);
  }

  const recorded = recordPublication({ slug, platform: "devto", url: data.url, title });
  console.log(JSON.stringify({ ok: true, platform: "devto", url: data.url, id: data.id, recorded }, null, 2));
}

async function cmdPublishHashnode(args) {
  const slug = args.slug;
  const file = args.file;
  const dryRun = Boolean(args["dry-run"]);
  if (!slug || !file) throw new Error("Укажите --slug и --file");

  const { meta, body } = parseMarkdownFile(file);
  const title = args.title || meta.title;
  if (!title) throw new Error("Не найден заголовок (title во frontmatter или --title)");

  const rawTags = String(args.tags || meta.tags || "webdev,seo,ai")
    .split(",")
    .map((t) => t.trim().toLowerCase().replace(/[^a-z0-9-]/g, ""))
    .filter(Boolean)
    .slice(0, 5)
    .map((t) => ({ slug: t, name: t }));

  const canonicalUrl = `${SITE_ORIGIN}/blog/${slug}/`;
  const coverUrl = meta.cover
    ? meta.cover.startsWith("http")
      ? meta.cover
      : `${SITE_ORIGIN}${meta.cover}`
    : `${SITE_ORIGIN}/blog/${slug}/cover.jpg`;

  const publicationId = getSecret("HASHNODE_PUBLICATION_ID");
  const token = getSecret("HASHNODE_TOKEN");

  const input = {
    title,
    publicationId: publicationId || "<HASHNODE_PUBLICATION_ID>",
    contentMarkdown: body,
    originalArticleURL: canonicalUrl,
    tags: rawTags,
    coverImageOptions: { coverImageURL: coverUrl },
    ...(meta.description ? { subtitle: meta.description.slice(0, 160) } : {}),
  };

  if (dryRun) {
    console.log(JSON.stringify({ ok: true, dryRun: true, platform: "hashnode", input }, null, 2));
    return;
  }

  if (!token || !publicationId) {
    throw new Error(`Не заданы HASHNODE_TOKEN или HASHNODE_PUBLICATION_ID (добавьте в ${FACTORY_ENV_PATH})`);
  }

  const query = `
    mutation PublishPost($input: PublishPostInput!) {
      publishPost(input: $input) {
        post {
          id
          url
          title
        }
      }
    }
  `;

  const res = await fetch("https://gql.hashnode.com", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: token,
    },
    body: JSON.stringify({ query, variables: { input } }),
  });

  const data = await res.json().catch(() => ({}));
  const post = data?.data?.publishPost?.post;
  if (!res.ok || data.errors || !post?.url) {
    throw new Error(`Hashnode API error (${res.status}): ${JSON.stringify(data)}`);
  }

  const recorded = recordPublication({ slug, platform: "hashnode", url: post.url, title });
  console.log(JSON.stringify({ ok: true, platform: "hashnode", url: post.url, id: post.id, recorded }, null, 2));
}

function cmdRecord(args) {
  const recorded = recordPublication({
    slug: args.slug,
    platform: args.platform,
    url: args.url,
    title: args.title,
  });
  console.log(JSON.stringify({ ok: true, recorded }, null, 2));
}

function cmdStatus() {
  const data = loadDistributions();
  const counts = {};
  for (const id of Object.keys(data.platforms)) counts[id] = 0;
  for (const list of Object.values(data.posts)) {
    for (const item of list) {
      counts[item.platform] = (counts[item.platform] || 0) + 1;
    }
  }
  console.log(
    JSON.stringify(
      {
        ok: true,
        distributionsFile: DISTRIBUTIONS_PATH,
        envFile: FACTORY_ENV_PATH,
        distributedArticles: Object.keys(data.posts).length,
        publicationsByPlatform: counts,
        apiCredentials: {
          DEVTO_API_KEY: Boolean(getSecret("DEVTO_API_KEY")),
          HASHNODE_TOKEN: Boolean(getSecret("HASHNODE_TOKEN")),
          HASHNODE_PUBLICATION_ID: Boolean(getSecret("HASHNODE_PUBLICATION_ID")),
        },
      },
      null,
      2,
    ),
  );
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const cmd = args._[0];
  try {
    if (cmd === "pick") cmdPick(args);
    else if (cmd === "publish-devto") await cmdPublishDevto(args);
    else if (cmd === "publish-hashnode") await cmdPublishHashnode(args);
    else if (cmd === "record") cmdRecord(args);
    else if (cmd === "status") cmdStatus();
    else {
      console.error("Использование: distribute.mjs <pick|publish-devto|publish-hashnode|record|status>");
      process.exit(1);
    }
  } catch (err) {
    console.error(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : String(err) }));
    process.exit(1);
  }
}

main();
