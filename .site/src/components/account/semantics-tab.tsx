"use client";

import { useMemo, useState } from "react";
import { Check, Loader2, Search, Send } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { accPost, numFmt, type AccountProject, type BlogItem, type SeoReport } from "@/lib/account";
import { cn } from "@/lib/utils";
import { OrderButton } from "./order-banner";

type QueryKind = "commercial" | "info" | "other";

type DemandRow = {
  query: string;
  impressions: number;
  clicks: number;
  position: number;
  kind: QueryKind;
  inBlog: boolean;
};

const COMMERCIAL_RE = /\b(купить|цена|цены|стоимость|заказать|под ключ|услуг\w*|прайс|тариф\w*|недорого|доставка|магазин|подрядчик|студия|агентств\w*|монтаж|ремонт|разработк\w*|создание|перенос|аудит)\b/i;
const INFO_RE = /\b(как|что|почему|зачем|сколько|когда|где|отзыв\w*|чек-?лист|сравн\w*|аналог\w*|лучш\w*|топ|обзор|инструкц\w*|гайд|пример\w*|этап\w*|ошибк\w*|своими руками|виды|выбрать)\b/i;

function classifyQuery(q: string): QueryKind {
  if (COMMERCIAL_RE.test(q)) return "commercial";
  if (INFO_RE.test(q)) return "info";
  return "other";
}

function normWords(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[^a-zа-яё0-9\s]/gi, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4);
}

const KIND_META: Record<QueryKind, { label: string; cls: string }> = {
  commercial: { label: "Коммерческий", cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" },
  info: { label: "Вопрос / статья", cls: "border-brand/30 bg-brand-bg text-brand" },
  other: { label: "Бренд / ниша", cls: "border-border bg-muted text-muted-foreground" },
};

export function SemanticsTab({
  project,
  report,
  blog,
}: {
  project: AccountProject | null;
  report?: SeoReport | null;
  blog?: BlogItem[];
}) {
  const [filter, setFilter] = useState<"all" | "commercial" | "info">("all");
  const [search, setSearch] = useState("");
  const [newQuery, setNewQuery] = useState("");
  const [goal, setGoal] = useState<"page" | "article">("page");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const blogWordSets = useMemo(() => (blog ?? []).map((b) => new Set(normWords(b.title))), [blog]);

  const rows = useMemo<DemandRow[]>(() => {
    const map = new Map<string, { query: string; impressions: number; clicks: number; posSum: number; posImp: number }>();
    for (const src of report?.sources ?? []) {
      for (const q of src.queries ?? []) {
        const key = q.query.trim().toLowerCase();
        if (!key) continue;
        const cur = map.get(key);
        if (cur) {
          cur.impressions += q.impressions;
          cur.clicks += q.clicks;
          if (q.position > 0) {
            cur.posSum += q.position * q.impressions;
            cur.posImp += q.impressions;
          }
        } else {
          map.set(key, {
            query: q.query.trim(),
            impressions: q.impressions,
            clicks: q.clicks,
            posSum: q.position > 0 ? q.position * q.impressions : 0,
            posImp: q.position > 0 ? q.impressions : 0,
          });
        }
      }
    }

    return [...map.values()]
      .map((item) => {
        const words = normWords(item.query);
        const inBlog =
          words.length > 0 &&
          blogWordSets.some((set) => {
            const matched = words.filter((w) => set.has(w)).length;
            return matched >= Math.min(2, words.length);
          });
        return {
          query: item.query,
          impressions: item.impressions,
          clicks: item.clicks,
          position: item.posImp > 0 ? item.posSum / item.posImp : 0,
          kind: classifyQuery(item.query),
          inBlog,
        };
      })
      .sort((a, b) => b.impressions - a.impressions || b.clicks - a.clicks);
  }, [report, blogWordSets]);

  const counts = useMemo(() => {
    let commercial = 0;
    let info = 0;
    for (const r of rows) {
      if (r.kind === "commercial") commercial++;
      else if (r.kind === "info") info++;
    }
    return { all: rows.length, commercial, info };
  }, [rows]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter !== "all" && r.kind !== filter) return false;
      if (q && !r.query.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, filter, search]);

  async function submitQuery(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newQuery.trim();
    if (!trimmed) {
      setError("Введите запрос или тему.");
      return;
    }
    setBusy(true);
    setError("");
    setSent(false);
    try {
      await accPost("semantics_request", { project_id: project?.id ?? 0, query: trimmed, goal });
      setNewQuery("");
      setSent(true);
    } catch (err) {
      setError((err as Error).message || "Не удалось отправить запрос.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <form onSubmit={submitQuery} className="space-y-3 rounded-xl border bg-card p-5">
        <div>
          <h2 className="text-sm font-semibold">Добавить запрос или тему в работу</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Напишите, по какому запросу клиенты должны находить ваш сайт — возьмём в план новой страницы или статьи.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            required
            maxLength={300}
            placeholder="Например: ремонт ванной под ключ цена"
            value={newQuery}
            disabled={busy}
            onChange={(e) => {
              setNewQuery(e.target.value);
              if (error) setError("");
              if (sent) setSent(false);
            }}
            className="h-9 flex-1 rounded-md border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
          />
          <select
            aria-label="Куда направить запрос"
            value={goal}
            disabled={busy}
            onChange={(e) => setGoal(e.currentTarget.value as "page" | "article")}
            className="h-9 rounded-md border bg-background px-2.5 text-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
          >
            <option value="page">Страница услуги</option>
            <option value="article">Статья в Контент-завод</option>
          </select>
          <Button type="submit" size="sm" className="h-9 shrink-0" disabled={busy || !newQuery.trim()}>
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
            Отправить
          </Button>
        </div>

        {error && (
          <p role="alert" className="text-xs text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
        {sent && (
          <p role="status" className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <Check className="size-3.5" />
            Запрос добавлен в вашу заявку.
          </p>
        )}
      </form>

      <div className="grid gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => setFilter("all")}
          className={cn(
            "rounded-xl border bg-card p-4 text-left transition-colors hover:bg-accent/40",
            filter === "all" && "border-brand ring-1 ring-brand/40",
          )}
        >
          <p className="text-xs text-muted-foreground">Все запросы проекта</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{counts.all}</p>
        </button>
        <button
          type="button"
          onClick={() => setFilter("commercial")}
          className={cn(
            "rounded-xl border bg-card p-4 text-left transition-colors hover:bg-accent/40",
            filter === "commercial" && "border-brand ring-1 ring-brand/40",
          )}
        >
          <p className="text-xs text-muted-foreground">Коммерческие (под услуги)</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{counts.commercial}</p>
        </button>
        <button
          type="button"
          onClick={() => setFilter("info")}
          className={cn(
            "rounded-xl border bg-card p-4 text-left transition-colors hover:bg-accent/40",
            filter === "info" && "border-brand ring-1 ring-brand/40",
          )}
        >
          <p className="text-xs text-muted-foreground">Вопросы (под статьи)</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{counts.info}</p>
        </button>
      </div>

      <div className="rounded-xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
          <h2 className="text-sm font-semibold">Спрос по сайту {project?.host || ""}</h2>
          {rows.length > 0 && (
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                placeholder="Найти запрос…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-8 w-full rounded-md border bg-background pl-8 pr-2.5 text-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
              />
            </div>
          )}
        </div>

        {visible.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="px-4 py-2.5 font-normal">Запрос</th>
                  <th className="px-4 py-2.5 font-normal">Тип</th>
                  <th className="px-4 py-2.5 text-right font-normal">Показы</th>
                  <th className="px-4 py-2.5 text-right font-normal">Клики</th>
                  <th className="px-4 py-2.5 text-right font-normal">Позиция</th>
                  <th className="px-4 py-2.5 text-right font-normal">Статус</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => {
                  const meta = KIND_META[r.kind];
                  const statusLabel = r.inBlog
                    ? { text: "В Контент-заводе", cls: "text-brand" }
                    : r.position > 0 && r.position <= 10
                      ? { text: "В топ-10", cls: "text-emerald-600 dark:text-emerald-400" }
                      : r.position > 10 && r.position <= 30
                        ? { text: "Точка роста", cls: "text-amber-600 dark:text-amber-400" }
                        : { text: "Потенциал", cls: "text-muted-foreground" };
                  return (
                    <tr key={r.query} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="px-4 py-2.5 font-medium">{r.query}</td>
                      <td className="px-4 py-2.5">
                        <Badge variant="outline" className={cn("text-[11px]", meta.cls)}>
                          {meta.label}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">{numFmt.format(r.impressions)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{numFmt.format(r.clicks)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
                        {r.position > 0 ? r.position.toFixed(1) : "—"}
                      </td>
                      <td className={cn("px-4 py-2.5 text-right text-xs font-medium", statusLabel.cls)}>
                        {statusLabel.text}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-4 py-8 text-center text-xs text-muted-foreground">
            {rows.length === 0
              ? "Запросы появятся после подключения Яндекс Вебмастера или Google Search Console во вкладке «Аналитика»."
              : "По выбранному фильтру запросов нет."}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
        <p className="text-xs text-muted-foreground">
          Нужно собрать полное семантическое ядро ниши со структурой страниц и тем для блога?
        </p>
        <OrderButton kind="semantics" label="Заказать сбор семантики" />
      </div>
    </div>
  );
}
