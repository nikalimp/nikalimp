"use client";

import { useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  List,
  Network,
  RotateCcw,
  Search,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  numFmt,
  type AccountProject,
  type BlogItem,
  type CollectionGroup,
  type NewsItem,
  type SiteMapData,
  type SiteMapPage,
  type SiteMapSection,
  type SiteMapStatus,
} from "@/lib/account";
import { cn } from "@/lib/utils";

type ViewMode = "graph" | "list";
type SortKey = "clicks" | "impressions" | "position" | "status" | "path";

const STATUS_META: Record<
  SiteMapStatus,
  {
    label: string;
    badge: string;
    dot: string;
    svgFill: string;
    svgRing: string;
    order: number;
  }
> = {
  index: {
    label: "index",
    badge: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    dot: "bg-emerald-500",
    svgFill: "fill-emerald-500",
    svgRing: "fill-emerald-500/20 stroke-emerald-500/50",
    order: 0,
  },
  noindex: {
    label: "noindex",
    badge: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    dot: "bg-amber-500",
    svgFill: "fill-amber-500",
    svgRing: "fill-amber-500/20 stroke-amber-500/50",
    order: 1,
  },
  draft: {
    label: "draft",
    badge: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
    dot: "bg-sky-500",
    svgFill: "fill-sky-500",
    svgRing: "fill-sky-500/20 stroke-sky-500/50",
    order: 2,
  },
  archive: {
    label: "archive",
    badge: "border-border bg-muted text-muted-foreground",
    dot: "bg-muted-foreground",
    svgFill: "fill-muted-foreground",
    svgRing: "fill-muted-foreground/15 stroke-muted-foreground/40",
    order: 3,
  },
};

function normPath(raw: string): string {
  try {
    const p = /^https?:\/\//i.test(raw) ? new URL(raw).pathname : raw;
    return p.startsWith("/") ? p : `/${p}`;
  } catch {
    return raw.startsWith("/") ? raw : `/${raw}`;
  }
}

/** Если снимок ещё не содержит поля sitemap, собираем предварительную карту из коллекций, блога и новостей. */
function buildFallbackSiteMap(
  host: string,
  collections?: CollectionGroup[],
  blog?: BlogItem[],
  news?: NewsItem[],
): SiteMapData | null {
  const pages: SiteMapPage[] = [];
  const seen = new Set<string>();

  for (const col of collections ?? []) {
    for (const p of col.pages) {
      const path = normPath(p.url);
      if (seen.has(path)) continue;
      seen.add(path);
      pages.push({
        path,
        url: p.url.startsWith("http") ? p.url : `https://${host}${path}`,
        title: p.title,
        section: col.name,
        status: "index",
        impressions: p.impressions ?? 0,
        clicks: p.clicks ?? 0,
        position: p.position,
        ctr: p.ctr,
        google: p.google,
        yandex: p.yandex,
      });
    }
  }

  for (const b of blog ?? []) {
    const path = b.url ? normPath(b.url) : `/blog/${b.title.toLowerCase().replace(/[^a-zа-яё0-9]+/gi, "-")}/`;
    if (seen.has(path)) continue;
    seen.add(path);
    pages.push({
      path,
      url: b.url || `https://${host}${path}`,
      title: b.title,
      section: "Блог",
      status: b.status === "published" ? "index" : "draft",
      impressions: b.impressions ?? 0,
      clicks: b.clicks ?? 0,
      position: b.position,
      ctr: b.ctr,
      google: b.google,
      yandex: b.yandex,
    });
  }

  for (const n of news ?? []) {
    const path = n.url ? normPath(n.url) : `/news/${n.date}/`;
    if (seen.has(path)) continue;
    seen.add(path);
    pages.push({
      path,
      url: n.url || `https://${host}${path}`,
      title: n.title,
      section: "Новости",
      status: n.status === "published" ? "index" : "draft",
      impressions: 0,
      clicks: 0,
    });
  }

  if (pages.length === 0) return null;

  const counts: Record<SiteMapStatus, number> = { index: 0, noindex: 0, draft: 0, archive: 0 };
  const secMap = new Map<string, SiteMapSection>();
  for (const p of pages) {
    counts[p.status]++;
    const cur = secMap.get(p.section) ?? {
      name: p.section,
      prefix: "/",
      total: 0,
      index: 0,
      noindex: 0,
      draft: 0,
      archive: 0,
      impressions: 0,
      clicks: 0,
    };
    cur.total++;
    cur[p.status]++;
    cur.impressions += p.impressions;
    cur.clicks += p.clicks;
    secMap.set(p.section, cur);
  }

  return {
    updatedAt: new Date().toISOString(),
    total: pages.length,
    counts,
    sections: [...secMap.values()].sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions || b.total - a.total),
    pages: pages.sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions),
  };
}

type GraphNode = {
  id: string;
  kind: "root" | "section" | "page";
  label: string;
  x: number;
  y: number;
  innerR: number;
  outerR: number;
  status: SiteMapStatus;
  impressions: number;
  clicks: number;
  page?: SiteMapPage;
  section?: SiteMapSection;
};

type GraphEdge = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  strong?: boolean;
};

function scaleInner(clicks: number, maxClicks: number): number {
  if (clicks <= 0) return 3.5;
  const ratio = Math.log10(clicks + 1) / Math.max(1, Math.log10(maxClicks + 1));
  return 4.5 + ratio * 11;
}

function scaleOuter(impressions: number, maxImp: number, innerR: number): number {
  if (impressions <= 0) return innerR;
  const ratio = Math.log10(impressions + 1) / Math.max(1, Math.log10(maxImp + 1));
  return Math.max(innerR + 3, 7 + ratio * 20);
}

function SiteMapGraph({
  host,
  pages,
  sections,
  selectedSection,
  onSelectPage,
  selectedPage,
}: {
  host: string;
  pages: SiteMapPage[];
  sections: SiteMapSection[];
  selectedSection: string;
  onSelectPage: (p: SiteMapPage | null) => void;
  selectedPage: SiteMapPage | null;
}) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ startX: number; startY: number; panX: number; panY: number } | null>(null);

  const { nodes, edges, shownCount } = useMemo(() => {
    const W = 920;
    const H = 560;
    const cx = W / 2;
    const cy = H / 2;

    const visiblePages = pages.slice(0, 140);
    const maxClicks = Math.max(1, ...visiblePages.map((p) => p.clicks));
    const maxImp = Math.max(1, ...visiblePages.map((p) => p.impressions));

    const bySection = new Map<string, SiteMapPage[]>();
    for (const p of visiblePages) {
      const list = bySection.get(p.section) ?? [];
      list.push(p);
      bySection.set(p.section, list);
    }

    const activeSections = sections.filter((s) =>
      selectedSection === "Все" ? bySection.has(s.name) : s.name === selectedSection && bySection.has(s.name),
    );
    const secList = activeSections.length > 0
      ? activeSections
      : [...bySection.keys()].map((name) => ({
          name,
          prefix: "/",
          total: bySection.get(name)?.length ?? 0,
          index: 0,
          noindex: 0,
          draft: 0,
          archive: 0,
          impressions: (bySection.get(name) ?? []).reduce((a, x) => a + x.impressions, 0),
          clicks: (bySection.get(name) ?? []).reduce((a, x) => a + x.clicks, 0),
        }));

    const outNodes: GraphNode[] = [
      {
        id: "root",
        kind: "root",
        label: host,
        x: cx,
        y: cy,
        innerR: 15,
        outerR: 22,
        status: "index",
        impressions: visiblePages.reduce((s, p) => s + p.impressions, 0),
        clicks: visiblePages.reduce((s, p) => s + p.clicks, 0),
      },
    ];
    const outEdges: GraphEdge[] = [];

    const singleSection = secList.length === 1;
    const secOrbit = singleSection ? 0 : Math.min(185, 115 + secList.length * 6);

    secList.forEach((sec, si) => {
      const angle = singleSection ? 0 : (si / secList.length) * Math.PI * 2 - Math.PI / 2;
      const sx = cx + Math.cos(angle) * secOrbit;
      const sy = cy + Math.sin(angle) * secOrbit;

      if (!singleSection) {
        outEdges.push({ x1: cx, y1: cy, x2: sx, y2: sy, strong: true });
        outNodes.push({
          id: `sec:${sec.name}`,
          kind: "section",
          label: `${sec.name} (${sec.total})`,
          x: sx,
          y: sy,
          innerR: 9,
          outerR: 14,
          status: sec.index > 0 ? "index" : sec.noindex > 0 ? "noindex" : sec.draft > 0 ? "draft" : "archive",
          impressions: sec.impressions,
          clicks: sec.clicks,
          section: sec,
        });
      }

      const secPages = bySection.get(sec.name) ?? [];
      const sectorSpan = singleSection ? Math.PI * 2 : Math.min(Math.PI * 1.15, (Math.PI * 2) / Math.max(3, secList.length) + 0.55);

      secPages.forEach((p, pi) => {
        const ring = Math.floor(pi / (singleSection ? 24 : 10));
        const posInRing = pi % (singleSection ? 24 : 10);
        const countInRing = Math.min(singleSection ? 24 : 10, secPages.length - ring * (singleSection ? 24 : 10));
        const localAngle = singleSection
          ? (posInRing / Math.max(1, countInRing)) * Math.PI * 2 + ring * 0.25
          : angle - sectorSpan / 2 + ((posInRing + 0.5) / Math.max(1, countInRing)) * sectorSpan;
        const dist = (singleSection ? 95 : 54) + ring * (singleSection ? 58 : 34);
        const px = sx + Math.cos(localAngle) * dist;
        const py = sy + Math.sin(localAngle) * dist;

        const innerR = scaleInner(p.clicks, maxClicks);
        const outerR = scaleOuter(p.impressions, maxImp, innerR);

        outEdges.push({ x1: sx, y1: sy, x2: px, y2: py });
        outNodes.push({
          id: p.path,
          kind: "page",
          label: p.title,
          x: px,
          y: py,
          innerR,
          outerR,
          status: p.status,
          impressions: p.impressions,
          clicks: p.clicks,
          page: p,
        });
      });
    });

    return { nodes: outNodes, edges: outEdges, shownCount: visiblePages.length };
  }, [host, pages, sections, selectedSection]);

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex size-4 items-center justify-center rounded-full border border-emerald-500/60 bg-emerald-500/20">
                <span className="size-1.5 rounded-full bg-emerald-500" />
              </span>
              Внешнее кольцо — показы, центр — клики
            </span>
            {(["index", "noindex", "draft", "archive"] as SiteMapStatus[]).map((st) => (
              <span key={st} className="inline-flex items-center gap-1">
                <span className={cn("size-2 rounded-full", STATUS_META[st].dot)} />
                {STATUS_META[st].label}
              </span>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.6, +(z + 0.25).toFixed(2)))}
              aria-label="Приблизить"
              className="inline-flex size-7 items-center justify-center rounded-md border bg-background hover:bg-accent"
            >
              <ZoomIn className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))}
              aria-label="Отдалить"
              className="inline-flex size-7 items-center justify-center rounded-md border bg-background hover:bg-accent"
            >
              <ZoomOut className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              aria-label="Сбросить масштаб"
              className="inline-flex size-7 items-center justify-center rounded-md border bg-background hover:bg-accent"
            >
              <RotateCcw className="size-3.5" />
            </button>
          </div>
        </div>

        <svg
          viewBox="0 0 920 560"
          className="h-[460px] w-full cursor-grab select-none active:cursor-grabbing sm:h-[520px]"
          onWheel={(e) => {
            e.preventDefault();
            const delta = e.deltaY < 0 ? 0.15 : -0.15;
            setZoom((z) => Math.min(2.6, Math.max(0.5, +(z + delta).toFixed(2))));
          }}
          onMouseDown={(e) => {
            dragRef.current = { startX: e.clientX, startY: e.clientY, panX: pan.x, panY: pan.y };
          }}
          onMouseMove={(e) => {
            if (!dragRef.current) return;
            setPan({
              x: dragRef.current.panX + (e.clientX - dragRef.current.startX) / zoom,
              y: dragRef.current.panY + (e.clientY - dragRef.current.startY) / zoom,
            });
          }}
          onMouseUp={() => {
            dragRef.current = null;
          }}
          onMouseLeave={() => {
            dragRef.current = null;
          }}
        >
          <g transform={`translate(${460 + pan.x * zoom}, ${280 + pan.y * zoom}) scale(${zoom}) translate(-460, -280)`}>
            {edges.map((e, i) => (
              <line
                key={i}
                x1={e.x1}
                y1={e.y1}
                x2={e.x2}
                y2={e.y2}
                className={e.strong ? "stroke-border" : "stroke-border/60"}
                strokeWidth={e.strong ? 1.4 : 0.8}
              />
            ))}

            {nodes.map((n) => {
              const meta = STATUS_META[n.status];
              const isSelected = n.page && selectedPage?.path === n.page.path;
              return (
                <g
                  key={n.id}
                  transform={`translate(${n.x}, ${n.y})`}
                  className={n.kind === "page" ? "cursor-pointer" : undefined}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (n.page) onSelectPage(n.page);
                  }}
                >
                  {/* Внешняя окружность — показы (impressions) */}
                  {n.outerR > n.innerR && (
                    <circle
                      r={n.outerR}
                      className={cn(
                        n.kind === "root" ? "fill-brand/15 stroke-brand/50" : meta.svgRing,
                        isSelected && "stroke-foreground",
                      )}
                      strokeWidth={isSelected ? 2 : 1}
                    />
                  )}
                  {/* Внутренняя окружность — клики / визиты (clicks) */}
                  <circle
                    r={n.innerR}
                    className={cn(
                      n.kind === "root" ? "fill-brand" : meta.svgFill,
                      isSelected && "stroke-background",
                    )}
                    strokeWidth={isSelected ? 2 : 0}
                  />
                  {(n.kind === "root" || n.kind === "section" || isSelected || n.clicks >= 15) && (
                    <text
                      y={n.outerR + 12}
                      textAnchor="middle"
                      className="pointer-events-none fill-foreground text-[10px] font-medium"
                    >
                      {n.label.length > 26 ? `${n.label.slice(0, 25)}…` : n.label}
                    </text>
                  )}
                  <title>
                    {`${n.label}\nСтатус: ${n.status}\nКлики: ${numFmt.format(n.clicks)} · Показы: ${numFmt.format(n.impressions)}`}
                  </title>
                </g>
              );
            })}
          </g>
        </svg>

        {pages.length > shownCount && (
          <p className="border-t bg-muted/20 px-3 py-1.5 text-[11px] text-muted-foreground">
            На графе показаны топ-{shownCount} страниц из {numFmt.format(pages.length)} по кликам и показам. Выберите конкретный раздел или переключитесь на «Список», чтобы увидеть все.
          </p>
        )}
      </div>

      {selectedPage && (
        <div className="rounded-xl border bg-card p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className={cn("rounded-full border px-2 py-0.5 font-mono text-[11px] font-medium", STATUS_META[selectedPage.status].badge)}>
                  {STATUS_META[selectedPage.status].label}
                </span>
                <span className="text-xs text-muted-foreground">{selectedPage.section}</span>
              </div>
              <p className="mt-1.5 font-semibold leading-snug">{selectedPage.title}</p>
              <p className="mt-0.5 truncate font-mono text-xs text-muted-foreground">{selectedPage.path}</p>
            </div>
            <a
              href={selectedPage.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border px-3 text-xs font-medium hover:bg-accent"
            >
              Открыть
              <ArrowUpRight className="size-3.5" />
            </a>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-lg border bg-background p-2.5">
              <p className="text-[11px] text-muted-foreground">Клики / визиты</p>
              <p className="mt-0.5 font-mono text-base font-semibold">{numFmt.format(selectedPage.clicks)}</p>
            </div>
            <div className="rounded-lg border bg-background p-2.5">
              <p className="text-[11px] text-muted-foreground">Показы</p>
              <p className="mt-0.5 font-mono text-base font-semibold">{numFmt.format(selectedPage.impressions)}</p>
            </div>
            <div className="rounded-lg border bg-background p-2.5">
              <p className="text-[11px] text-muted-foreground">Ср. позиция</p>
              <p className="mt-0.5 font-mono text-base font-semibold">
                {selectedPage.position ? selectedPage.position.toFixed(1) : "—"}
              </p>
            </div>
            <div className="rounded-lg border bg-background p-2.5">
              <p className="text-[11px] text-muted-foreground">Google / Яндекс</p>
              <p className="mt-0.5 font-mono text-xs font-medium">
                G: {numFmt.format(selectedPage.google?.clicks ?? 0)} · Я: {numFmt.format(selectedPage.yandex?.clicks ?? 0)}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function SitemapTab({
  project,
  sitemap,
  collections,
  blog,
  news,
}: {
  project: AccountProject | null;
  sitemap?: SiteMapData | null;
  collections?: CollectionGroup[];
  blog?: BlogItem[];
  news?: NewsItem[];
}) {
  const host = project?.host || "nikalimp.ru";
  const data = useMemo(
    () => (sitemap && sitemap.total > 0 ? sitemap : buildFallbackSiteMap(host, collections, blog, news)),
    [sitemap, host, collections, blog, news],
  );

  const [view, setView] = useState<ViewMode>("graph");
  const [statusFilter, setStatusFilter] = useState<SiteMapStatus | "all">("all");
  const [sectionFilter, setSectionFilter] = useState<string>("Все");
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("clicks");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const [limit, setLimit] = useState(50);
  const [selectedPage, setSelectedPage] = useState<SiteMapPage | null>(null);

  const filteredPages = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    const list = data.pages.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (sectionFilter !== "Все" && p.section !== sectionFilter) return false;
      if (!q) return true;
      return p.title.toLowerCase().includes(q) || p.path.toLowerCase().includes(q) || p.section.toLowerCase().includes(q);
    });

    const dir = sortDir === "desc" ? -1 : 1;
    return [...list].sort((a, b) => {
      if (sortBy === "clicks") return (a.clicks - b.clicks) * dir || (a.impressions - b.impressions) * dir;
      if (sortBy === "impressions") return (a.impressions - b.impressions) * dir || (a.clicks - b.clicks) * dir;
      if (sortBy === "position") {
        const pa = a.position ?? 9999;
        const pb = b.position ?? 9999;
        return (pa - pb) * (sortDir === "asc" ? 1 : -1);
      }
      if (sortBy === "status") return (STATUS_META[a.status].order - STATUS_META[b.status].order) * dir;
      return a.path.localeCompare(b.path, "ru") * dir;
    });
  }, [data, statusFilter, sectionFilter, query, sortBy, sortDir]);

  function toggleSort(key: SortKey) {
    if (sortBy === key) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortBy(key);
      setSortDir(key === "position" || key === "path" ? "asc" : "desc");
    }
  }

  if (!data) {
    return (
      <div className="rounded-xl border bg-card p-8 text-center">
        <Network className="mx-auto size-8 text-muted-foreground" />
        <p className="mt-3 font-medium">Карта сайта для {host} ещё не собрана</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Как только пройдёт ближайшая синхронизация с паспортом проекта, здесь появятся все страницы со статусами index, noindex, draft и archive, показами и кликами.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* KPI-счётчики по статусам */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <button
          type="button"
          onClick={() => setStatusFilter("all")}
          className={cn(
            "rounded-xl border bg-card p-3.5 text-left transition-colors hover:border-brand/40",
            statusFilter === "all" && "border-brand bg-brand-bg/40",
          )}
        >
          <p className="text-xs text-muted-foreground">Всего страниц</p>
          <p className="mt-1 font-mono text-2xl font-semibold">{numFmt.format(data.total)}</p>
        </button>
        {(["index", "noindex", "draft", "archive"] as SiteMapStatus[]).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter((cur) => (cur === st ? "all" : st))}
            className={cn(
              "rounded-xl border bg-card p-3.5 text-left transition-colors hover:border-brand/40",
              statusFilter === st && "border-brand bg-brand-bg/40",
            )}
          >
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className={cn("size-2 rounded-full", STATUS_META[st].dot)} />
              {STATUS_META[st].label}
            </p>
            <p className="mt-1 font-mono text-2xl font-semibold">{numFmt.format(data.counts[st])}</p>
          </button>
        ))}
      </div>

      {/* Панель управления: вид, поиск, раздел */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex self-start rounded-lg border bg-card p-1">
          <button
            type="button"
            onClick={() => setView("graph")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              view === "graph" ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Network className="size-3.5" />
            Граф
          </button>
          <button
            type="button"
            onClick={() => setView("list")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              view === "list" ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <List className="size-3.5" />
            Список
          </button>
        </div>

        <div className="flex flex-1 flex-wrap items-center gap-2 sm:justify-end">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(50);
              }}
              placeholder="Поиск по URL или названию…"
              className="h-9 w-full rounded-lg border bg-background pl-8 pr-3 text-xs outline-none focus:border-ring focus:ring-2 focus:ring-ring/30"
            />
          </div>

          <select
            aria-label="Раздел сайта"
            value={sectionFilter}
            onChange={(e) => {
              setSectionFilter(e.target.value);
              setLimit(50);
            }}
            className="h-9 rounded-lg border bg-background px-2.5 text-xs outline-none focus:border-ring"
          >
            <option value="Все">Все разделы ({data.sections.length})</option>
            {data.sections.map((s) => (
              <option key={s.name} value={s.name}>
                {s.name} ({numFmt.format(s.total)})
              </option>
            ))}
          </select>
        </div>
      </div>

      {view === "graph" ? (
        <SiteMapGraph
          host={host}
          pages={filteredPages}
          sections={data.sections}
          selectedSection={sectionFilter}
          selectedPage={selectedPage}
          onSelectPage={setSelectedPage}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b bg-muted/40 text-muted-foreground">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">
                    <button type="button" onClick={() => toggleSort("path")} className="inline-flex items-center gap-1 hover:text-foreground">
                      Страница
                      {sortBy === "path" && (sortDir === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                    </button>
                  </th>
                  <th className="px-3 py-2.5 font-medium">Раздел</th>
                  <th className="px-3 py-2.5 font-medium">
                    <button type="button" onClick={() => toggleSort("status")} className="inline-flex items-center gap-1 hover:text-foreground">
                      Статус
                      {sortBy === "status" && (sortDir === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                    </button>
                  </th>
                  <th className="px-3 py-2.5 text-right font-medium">
                    <button type="button" onClick={() => toggleSort("clicks")} className="inline-flex items-center gap-1 hover:text-foreground">
                      Клики
                      {sortBy === "clicks" && (sortDir === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                    </button>
                  </th>
                  <th className="px-3 py-2.5 text-right font-medium">
                    <button type="button" onClick={() => toggleSort("impressions")} className="inline-flex items-center gap-1 hover:text-foreground">
                      Показы
                      {sortBy === "impressions" && (sortDir === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                    </button>
                  </th>
                  <th className="px-3 py-2.5 text-right font-medium">
                    <button type="button" onClick={() => toggleSort("position")} className="inline-flex items-center gap-1 hover:text-foreground">
                      Позиция
                      {sortBy === "position" && (sortDir === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredPages.slice(0, limit).map((p) => (
                  <tr key={p.path} className="hover:bg-accent/40">
                    <td className="max-w-[320px] px-3.5 py-2.5">
                      <a href={p.url} target="_blank" rel="noopener noreferrer" className="group block">
                        <span className="block truncate font-medium group-hover:text-brand">{p.title}</span>
                        <span className="block truncate font-mono text-[11px] text-muted-foreground">{p.path}</span>
                      </a>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-muted-foreground">{p.section}</td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <span className={cn("inline-flex rounded-full border px-2 py-0.5 font-mono text-[11px] font-medium", STATUS_META[p.status].badge)}>
                        {STATUS_META[p.status].label}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono font-medium">{numFmt.format(p.clicks)}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono text-muted-foreground">{numFmt.format(p.impressions)}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono text-muted-foreground">
                      {p.position ? p.position.toFixed(1) : "—"}
                    </td>
                  </tr>
                ))}
                {filteredPages.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                      По выбранным фильтрам страниц нет.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {filteredPages.length > limit && (
            <div className="border-t p-3 text-center">
              <button
                type="button"
                onClick={() => setLimit((n) => n + 50)}
                className="rounded-lg border bg-background px-4 py-1.5 text-xs font-medium hover:bg-accent"
              >
                Показать ещё 50 (показано {limit} из {numFmt.format(filteredPages.length)})
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
