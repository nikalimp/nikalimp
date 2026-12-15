"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Loader2, Plus, Search, Sparkles, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { accGet, accPost, numFmt, type AccountProject, type BlogItem, type ProjectQuery, type SeoReport } from "@/lib/account";
import { cn } from "@/lib/utils";
import { OrderButton } from "./order-banner";

type QueryKind = ProjectQuery["kind"];

type DemandRow = {
  query: string;
  impressions: number;
  clicks: number;
  position: number;
  kind: QueryKind;
  inBlog: boolean;
};

type WordstatItem = { phrase: string; count: number };

const COMMERCIAL_RE = /\b(купить|цена|цены|стоимость|заказать|под ключ|услуг\w*|прайс|тариф\w*|недорого|доставка|магазин|подрядчик|студия|агентств\w*|монтаж|ремонт|разработк\w*|создание|перенос|аудит)\b/i;
const INFO_RE = /\b(как|что|почему|зачем|сколько|когда|где|отзыв\w*|чек-?лист|сравн\w*|аналог\w*|лучш\w*|топ|обзор|инструкц\w*|гайд|пример\w*|этап\w*|ошибк\w*|своими руками|виды|выбрать)\b/i;

function classifyQuery(q: string): QueryKind {
  if (COMMERCIAL_RE.test(q)) return "commercial";
  if (INFO_RE.test(q)) return "info";
  return "brand";
}

function normWords(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[^a-zа-яё0-9\s]/gi, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4);
}

const KIND_META: Record<QueryKind, { label: string; cls: string }> = {
  commercial: { label: "Поиск услуги", cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" },
  info: { label: "Вопрос", cls: "border-brand/30 bg-brand-bg text-brand" },
  geo: { label: "ИИ-запрос (GEO)", cls: "border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-400" },
  brand: { label: "Бренд / ниша", cls: "border-border bg-muted text-muted-foreground" },
};

function mergeQueries(passportItems: ProjectQuery[], clientItems: ProjectQuery[]): ProjectQuery[] {
  const map = new Map<string, ProjectQuery>();
  for (const item of passportItems) {
    const key = item.text.trim().toLowerCase();
    if (key) map.set(key, { ...item, text: item.text.trim() });
  }
  for (const item of clientItems) {
    const key = item.text.trim().toLowerCase();
    if (!key) continue;
    const prev = map.get(key);
    map.set(key, {
      text: item.text.trim(),
      kind: item.kind ?? prev?.kind ?? "commercial",
      cluster: item.cluster || prev?.cluster || "",
      region: item.region || prev?.region || "",
      priority: item.priority ?? prev?.priority ?? "mid",
      source: item.source ?? prev?.source ?? "client",
      targetUrl: item.targetUrl || prev?.targetUrl || "",
      status: item.status ?? prev?.status ?? "active",
      addedAt: item.addedAt || prev?.addedAt || "",
    });
  }
  return [...map.values()];
}

export function SemanticsTab({
  project,
  report,
  blog,
  passportQueries,
}: {
  project: AccountProject | null;
  report?: SeoReport | null;
  blog?: BlogItem[];
  passportQueries?: ProjectQuery[];
}) {
  const [cloud, setCloud] = useState<ProjectQuery[]>(passportQueries ?? []);
  const [cloudLoaded, setCloudLoaded] = useState(false);
  const [cloudFilter, setCloudFilter] = useState<"all" | QueryKind>("all");
  const [cloudSearch, setCloudSearch] = useState("");
  const [newQuery, setNewQuery] = useState("");
  const [newKind, setNewKind] = useState<QueryKind>("commercial");
  const [newCluster, setNewCluster] = useState("");
  const [bulkMode, setBulkMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState("");

  // Wordstat (если подключён на сервере)
  const [wsEnabled, setWsEnabled] = useState(false);
  const [wsPhrase, setWsPhrase] = useState("");
  const [wsBusy, setWsBusy] = useState(false);
  const [wsItems, setWsItems] = useState<WordstatItem[]>([]);
  const [wsLeft, setWsLeft] = useState<number | null>(null);
  const [wsError, setWsError] = useState("");

  // Фактический спрос из GSC / Вебмастера
  const [filter, setFilter] = useState<"all" | "commercial" | "info">("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetch("/api/wordstat.php?status")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { enabled?: boolean } | null) => {
        if (d?.enabled) setWsEnabled(true);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!project?.id) {
      setCloud(passportQueries ?? []);
      setCloudLoaded(true);
      return;
    }
    let current = true;
    accGet<{ queries?: ProjectQuery[] }>("market_data", { project_id: project.id })
      .then((res) => {
        if (!current) return;
        setCloud(mergeQueries(passportQueries ?? [], res.queries ?? []));
        setCloudLoaded(true);
      })
      .catch(() => {
        if (!current) return;
        setCloud(passportQueries ?? []);
        setCloudLoaded(true);
      });
    return () => {
      current = false;
    };
  }, [project?.id, passportQueries]);

  const blogWordSets = useMemo(() => (blog ?? []).map((b) => new Set(normWords(b.title))), [blog]);
  const cloudKeys = useMemo(() => new Set(cloud.map((q) => q.text.trim().toLowerCase())), [cloud]);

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

  const cloudCounts = useMemo(() => {
    const c = { all: cloud.length, commercial: 0, info: 0, geo: 0, brand: 0 };
    for (const item of cloud) c[item.kind] += 1;
    return c;
  }, [cloud]);

  const visibleCloud = useMemo(() => {
    const needle = cloudSearch.trim().toLowerCase();
    return cloud.filter((q) => {
      if (cloudFilter !== "all" && q.kind !== cloudFilter) return false;
      if (needle && !q.text.toLowerCase().includes(needle) && !(q.cluster ?? "").toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [cloud, cloudFilter, cloudSearch]);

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

  async function persistCloud(next: ProjectQuery[]) {
    if (!project?.id) return;
    setBusy(true);
    setError("");
    setSavedNotice(false);
    try {
      const res = await accPost<{ queries: ProjectQuery[] }>("queries_save", {
        project_id: project.id,
        queries: next,
      });
      setCloud(res.queries);
      setSavedNotice(true);
    } catch (err) {
      setError((err as Error).message || "Не удалось сохранить облако запросов.");
    } finally {
      setBusy(false);
    }
  }

  async function submitCloudQuery(e: React.FormEvent) {
    e.preventDefault();
    const lines = (bulkMode ? newQuery.split(/\r?\n/) : [newQuery]).map((s) => s.trim()).filter(Boolean);
    if (!lines.length) {
      setError("Введите хотя бы один запрос.");
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const additions: ProjectQuery[] = lines.map((text) => ({
      text,
      kind: newKind,
      cluster: newCluster.trim(),
      priority: "mid",
      source: "client",
      status: "active",
      addedAt: today,
    }));
    await persistCloud(mergeQueries(cloud, additions));
    setNewQuery("");
  }

  async function addSingleToCloud(text: string, kind: QueryKind, source: ProjectQuery["source"]) {
    const today = new Date().toISOString().slice(0, 10);
    const next = mergeQueries(cloud, [
      {
        text,
        kind,
        priority: "mid",
        source,
        status: "active",
        addedAt: today,
      },
    ]);
    await persistCloud(next);
  }

  async function removeFromCloud(text: string) {
    const key = text.trim().toLowerCase();
    await persistCloud(cloud.filter((q) => q.text.trim().toLowerCase() !== key));
  }

  async function runWordstat(e: React.FormEvent) {
    e.preventDefault();
    const phrase = wsPhrase.trim();
    if (!phrase) return;
    setWsBusy(true);
    setWsError("");
    try {
      const r = await fetch("/api/wordstat.php", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "top", phrase, region: "225" }),
      });
      const data = (await r.json()) as { results?: WordstatItem[]; left?: number; error?: string };
      if (!r.ok || data.error) {
        setWsError(data.error || "Не удалось получить данные Вордстата.");
      } else {
        setWsItems((data.results ?? []).slice(0, 20));
        if (typeof data.left === "number") setWsLeft(data.left);
      }
    } catch {
      setWsError("Ошибка соединения с Яндекс Вордстатом.");
    } finally {
      setWsBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={submitCloudQuery} className="space-y-3 rounded-xl border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">Облако запросов проекта</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Целевые поисковые и ИИ-запросы для продвижения, контент-завода и GEO-замеров. Изменения автоматически синхронизируются с паспортом.
            </p>
          </div>
          <Button type="button" size="sm" variant="outline" className="h-8 text-xs" onClick={() => setBulkMode((v) => !v)}>
            {bulkMode ? "Один запрос" : "Добавить списком"}
          </Button>
        </div>

        {bulkMode ? (
          <textarea
            rows={4}
            required
            placeholder="По одному запросу на строку"
            value={newQuery}
            disabled={busy}
            onChange={(e) => {
              setNewQuery(e.target.value);
              if (error) setError("");
              if (savedNotice) setSavedNotice(false);
            }}
            className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
          />
        ) : (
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
              if (savedNotice) setSavedNotice(false);
            }}
            className="h-9 w-full rounded-md border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
          />
        )}

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Тип запроса"
            value={newKind}
            disabled={busy}
            onChange={(e) => setNewKind(e.currentTarget.value as QueryKind)}
            className="h-9 rounded-md border bg-background px-2.5 text-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
          >
            <option value="commercial">Поиск услуги</option>
            <option value="info">Вопрос (для статей)</option>
            <option value="geo">ИИ-запрос (GEO)</option>
            <option value="brand">Бренд / ниша</option>
          </select>
          <input
            type="text"
            maxLength={120}
            placeholder="Кластер / группа (необязательно)"
            value={newCluster}
            disabled={busy}
            onChange={(e) => setNewCluster(e.target.value)}
            className="h-9 flex-1 rounded-md border bg-background px-3 text-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
          />
          <Button type="submit" size="sm" className="h-9 shrink-0" disabled={busy || !newQuery.trim()}>
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
            В облако
          </Button>
        </div>

        {error && (
          <p role="alert" className="text-xs text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
        {savedNotice && (
          <p role="status" className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <Check className="size-3.5" />
            Облако запросов сохранено.
          </p>
        )}
      </form>

      <div className="rounded-xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ["all", `Все (${cloudCounts.all})`],
                ["commercial", `Услуги (${cloudCounts.commercial})`],
                ["info", `Вопросы (${cloudCounts.info})`],
                ["geo", `GEO (${cloudCounts.geo})`],
                ["brand", `Бренд (${cloudCounts.brand})`],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setCloudFilter(k)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs transition-colors",
                  cloudFilter === k ? "bg-brand text-white" : "bg-muted/60 text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
              </button>
            ))}
          </div>
          {cloud.length > 0 && (
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                placeholder="Найти в облаке…"
                value={cloudSearch}
                onChange={(e) => setCloudSearch(e.target.value)}
                className="h-8 w-full rounded-md border bg-background pl-8 pr-2.5 text-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
              />
            </div>
          )}
        </div>

        {!cloudLoaded ? (
          <div className="flex items-center justify-center gap-2 px-4 py-6 text-xs text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" />
            Загружаем облако запросов…
          </div>
        ) : visibleCloud.length > 0 ? (
          <div className="flex flex-wrap gap-2 p-4">
            {visibleCloud.map((q) => {
              const meta = KIND_META[q.kind];
              return (
                <div
                  key={q.text}
                  className="inline-flex items-center gap-1.5 rounded-lg border bg-background px-2.5 py-1.5 text-xs"
                >
                  <span className="font-medium text-foreground">{q.text}</span>
                  <Badge variant="outline" className={cn("px-1.5 py-0 text-[10px]", meta.cls)}>
                    {meta.label}
                  </Badge>
                  {q.cluster && <span className="text-[11px] text-muted-foreground">· {q.cluster}</span>}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => removeFromCloud(q.text)}
                    aria-label={`Удалить запрос ${q.text}`}
                    className="ml-0.5 text-muted-foreground transition-colors hover:text-destructive"
                  >
                    <Trash2 className="size-3" />
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="px-4 py-6 text-center text-xs text-muted-foreground">
            {cloud.length === 0
              ? "Облако пока пустое. Добавьте целевые запросы выше или перенесите фразы из таблицы фактического спроса ниже."
              : "По выбранному фильтру запросов нет."}
          </div>
        )}
      </div>

      {wsEnabled && (
        <div className="space-y-3 rounded-xl border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold">
                <Sparkles className="size-4 text-brand" />
                Подбор из Яндекс Вордстата
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Проверьте частотность фразы и добавьте популярные запросы в облако в один клик.
              </p>
            </div>
            {wsLeft !== null && <span className="text-xs text-muted-foreground">Осталось проверок в месяце: {wsLeft}</span>}
          </div>
          <form onSubmit={runWordstat} className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              placeholder="Базовая фраза, например: строительство каркасных домов"
              value={wsPhrase}
              disabled={wsBusy}
              onChange={(e) => setWsPhrase(e.target.value)}
              className="h-9 flex-1 rounded-md border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
            />
            <Button type="submit" size="sm" variant="outline" className="h-9 shrink-0" disabled={wsBusy || !wsPhrase.trim()}>
              {wsBusy ? <Loader2 className="size-3.5 animate-spin" /> : <Search className="size-3.5" />}
              Проверить частотность
            </Button>
          </form>
          {wsError && <p className="text-xs text-red-600 dark:text-red-400">{wsError}</p>}
          {wsItems.length > 0 && (
            <div className="grid gap-1.5 pt-1 sm:grid-cols-2">
              {wsItems.map((item) => {
                const inCloud = cloudKeys.has(item.phrase.trim().toLowerCase());
                return (
                  <div key={item.phrase} className="flex items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{item.phrase}</p>
                      <p className="text-[11px] tabular-nums text-muted-foreground">{numFmt.format(item.count)} показов/мес</p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant={inCloud ? "ghost" : "outline"}
                      disabled={busy || inCloud}
                      onClick={() => addSingleToCloud(item.phrase, classifyQuery(item.phrase), "wordstat")}
                      className="h-7 shrink-0 px-2 text-[11px]"
                    >
                      {inCloud ? "В облаке" : "+ В облако"}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => setFilter("all")}
          className={cn(
            "rounded-xl border bg-card p-4 text-left transition-colors hover:bg-accent/40",
            filter === "all" && "border-brand ring-1 ring-brand/40",
          )}
        >
          <p className="text-xs text-muted-foreground">Фактический спрос (поиск)</p>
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
          <p className="text-xs text-muted-foreground">Поиск услуг</p>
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
                  <th className="px-4 py-2.5 text-right font-normal">Облако</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => {
                  const meta = KIND_META[r.kind];
                  const inCloud = cloudKeys.has(r.query.trim().toLowerCase());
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
                      <td className="px-4 py-2.5 text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant={inCloud ? "ghost" : "outline"}
                          disabled={busy || inCloud}
                          onClick={() => addSingleToCloud(r.query, r.kind, "gsc")}
                          className="h-7 px-2 text-[11px]"
                        >
                          {inCloud ? "В облаке" : "+ В облако"}
                        </Button>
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
