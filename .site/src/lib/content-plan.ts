import fs from "node:fs";
import path from "node:path";
import type { BlogItem } from "./account";

const PLAN_PATH = path.join(process.cwd(), "content", "factory", "plan.md");

function parseNum(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replace(/\s+/g, "").trim();
  if (!cleaned) return undefined;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : undefined;
}

function mapStatus(raw: string): BlogItem["status"] | null {
  const s = raw.trim().toLowerCase();
  if (s === "published") return "published";
  if (s === "ready") return "ready";
  if (s === "writing") return "writing";
  if (s === "refresh") return "refresh";
  if (s === "planned" || s === "scheduled") return "scheduled";
  return null;
}

function splitMarkdownRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  const cells: string[] = [];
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

export function getContentPlan(): BlogItem[] {
  if (!fs.existsSync(PLAN_PATH)) return [];
  const raw = fs.readFileSync(PLAN_PATH, "utf8");
  const start = raw.indexOf("<!-- plan:start -->");
  const end = raw.indexOf("<!-- plan:end -->");
  if (start === -1 || end === -1 || end <= start) return [];

  const block = raw.slice(start, end);
  const lines = block
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.startsWith("|"));

  if (lines.length < 3) return [];

  const items: BlogItem[] = [];
  for (const line of lines.slice(2)) {
    const cols = splitMarkdownRow(line);
    if (cols.length < 7) continue;
    const date = cols[0];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const status = mapStatus(cols[1]);
    if (!status) continue;

    const arc = cols[2] || "";
    const role = cols[3] || "";
    const cluster = cols[4] || arc;
    const title = cols[5] || "";
    const slug = cols[6] || "";
    if (!title) continue;

    const impressions = parseNum(cols[14]);
    const clicks = parseNum(cols[15]);

    items.push({
      date,
      title,
      status,
      ...(role ? { role } : {}),
      ...(cluster ? { cluster } : {}),
      ...(slug && status === "published" ? { url: `/blog/${slug}/` } : {}),
      ...(impressions !== undefined ? { impressions } : {}),
      ...(clicks !== undefined ? { clicks } : {}),
    });
  }

  return items.sort((a, b) => a.date.localeCompare(b.date));
}
