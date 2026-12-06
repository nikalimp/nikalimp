"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Activity, Check, Copy, ExternalLink, ListChecks, Loader2, TrendingDown, TrendingUp, Zap } from "lucide-react";
import { OrderButton } from "./order-banner";
import { Button } from "@/components/ui/button";
import { accGet, accPost, numFmt, type AccessInfo, type AccountTab, type ActivityItem, type AuditRecord, type SeoReport, type SeoSource } from "@/lib/account";
import { cn } from "@/lib/utils";
import { useAccountCart } from "./account-cart";

const ROADMAP_STEPS: { id: string; label: string; order: string; actionLabel: string; targetTab?: AccountTab }[] = [
  { id: "access", label: "Выдать доступ к Вебмастеру и Search Console", order: "analytics", actionLabel: "Инструкция доступа" },
  { id: "audit", label: "Провести технический и SEO-аудит сайта", order: "audit-review", actionLabel: "Открыть SEO-аудит", targetTab: "audit" },
  { id: "llms", label: "Внедрить llms.txt и Schema.org разметку", order: "geo", actionLabel: "Открыть GEO", targetTab: "geo" },
  { id: "collections", label: "Запустить программные коллекции страниц", order: "collections", actionLabel: "Открыть коллекции", targetTab: "collections" },
  { id: "blog", label: "Подключить Контент-завод", order: "blog", actionLabel: "Открыть Контент-завод", targetTab: "blog" },
];

function pct(v: number): string {
  return v > 0 ? `${(v * 100).toFixed(1)}%` : "—";
}

function pos(v: number): string {
  return v > 0 ? v.toFixed(1) : "—";
}

function Delta({
  cur,
  prev,
  ratio = false,
  lowerIsBetter = false,
}: {
  cur: number;
  prev?: number;
  ratio?: boolean;
  lowerIsBetter?: boolean;
}) {
  if (prev === undefined || prev === null || prev === 0) return null;
  const diff = ratio ? (cur - prev) * 100 : lowerIsBetter ? prev - cur : ((cur - prev) / prev) * 100;
  if (Math.abs(diff) < 0.05) return null;
  const good = diff > 0;
  const label = ratio
    ? `${diff > 0 ? "+" : ""}${diff.toFixed(1)} п.п.`
    : lowerIsBetter
      ? `${diff > 0 ? "↑" : "↓"} ${Math.abs(diff).toFixed(1)}`
      : `${diff > 0 ? "+" : ""}${Math.round(diff)}%`;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 text-xs font-medium tabular-nums",
        good ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400",
      )}
    >
      {good ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
      {label}
    </span>
  );
}

function combineSources(sources: SeoSource[]): SeoSource {
  const clicks = sources.reduce((s, x) => s + x.clicks, 0);
  const impressions = sources.reduce((s, x) => s + x.impressions, 0);
  const ctr = impressions > 0 ? clicks / impressions : 0;
  const posWeight = sources.reduce((s, x) => s + (x.position > 0 ? x.impressions : 0), 0);
  const position = posWeight > 0 ? sources.reduce((s, x) => s + (x.position > 0 ? x.position * x.impressions : 0), 0) / posWeight : 0;

  const prevList = sources.map((x) => x.prev).filter((p): p is NonNullable<SeoSource["prev"]> => Boolean(p));
  let prev: SeoSource["prev"] = null;
  if (prevList.length > 0) {
    const pClicks = prevList.reduce((s, p) => s + p.clicks, 0);
    const pImp = prevList.reduce((s, p) => s + p.impressions, 0);
    const pWeight = prevList.reduce((s, p) => s + (p.position > 0 ? p.impressions : 0), 0);
    prev = {
      clicks: pClicks,
      impressions: pImp,
      ctr: pImp > 0 ? pClicks / pImp : 0,
      position: pWeight > 0 ? prevList.reduce((s, p) => s + (p.position > 0 ? p.position * p.impressions : 0), 0) / pWeight : 0,
    };
  }

  const dailyMap = new Map<string, { date: string; clicks: number; impressions: number }>();
  for (const s of sources) {
    for (const d of s.daily ?? []) {
      const cur = dailyMap.get(d.date);
      if (cur) {
        cur.clicks += d.clicks;
        cur.impressions += d.impressions;
      } else {
        dailyMap.set(d.date, { ...d });
      }
    }
  }
  const daily = [...dailyMap.values()].sort((a, b) => a.date.localeCompare(b.date));

  const queryMap = new Map<string, { query: string; clicks: number; impressions: number; posSum: number; posImp: number }>();
  for (const s of sources) {
    for (const q of s.queries ?? []) {
      const key = q.query.trim().toLowerCase();
      const cur = queryMap.get(key);
      if (cur) {
        cur.clicks += q.clicks;
        cur.impressions += q.impressions;
        if (q.position > 0) {
          cur.posSum += q.position * q.impressions;
          cur.posImp += q.impressions;
        }
      } else {
        queryMap.set(key, {
          query: q.query,
          clicks: q.clicks,
          impressions: q.impressions,
          posSum: q.position > 0 ? q.position * q.impressions : 0,
          posImp: q.position > 0 ? q.impressions : 0,
        });
      }
    }
  }
  const queries = [...queryMap.values()]
    .map((q) => ({
      query: q.query,
      clicks: q.clicks,
      impressions: q.impressions,
      position: q.posImp > 0 ? q.posSum / q.posImp : 0,
    }))
    .sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions)
    .slice(0, 20);

  return { source: "all", clicks, impressions, ctr, position, prev, daily, queries };
}

function Sparkline({ daily }: { daily: { date: string; clicks: number; impressions: number }[] }) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  if (daily.length < 2) return null;
  const W = 520;
  const H = 96;
  const maxC = Math.max(...daily.map((d) => d.clicks), 1);
  const maxI = Math.max(...daily.map((d) => d.impressions), 1);
  const x = (i: number) => (i / (daily.length - 1)) * W;
  const yC = (v: number) => H - 6 - (v / maxC) * (H - 14);
  const yI = (v: number) => H - 6 - (v / maxI) * (H - 14);

  const lineC = daily.map((d, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${yC(d.clicks).toFixed(1)}`).join(" ");
  const areaI =
    `M0,${H} ` +
    daily.map((d, i) => `L${x(i).toFixed(1)},${yI(d.impressions).toFixed(1)}`).join(" ") +
    ` L${W},${H} Z`;

  const hovered = activeIdx !== null ? daily[activeIdx] : null;
  const hoveredCtr = hovered && hovered.impressions > 0 ? `${((hovered.clicks / hovered.impressions) * 100).toFixed(1)}%` : "—";

  function selectFromPointer(e: React.PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setActiveIdx(Math.round(ratio * (daily.length - 1)));
  }

  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">
          {hovered ? (
            <span className="tabular-nums">
              {hovered.date} · клики <strong className="text-brand">{numFmt.format(hovered.clicks)}</strong> · показы{" "}
              <strong className="text-foreground">{numFmt.format(hovered.impressions)}</strong> · CTR {hoveredCtr}
            </span>
          ) : (
            "Клики и показы за 28 дней"
          )}
        </span>
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-brand" /> Клики (пик {numFmt.format(maxC)})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-sm bg-brand/25" /> Показы (пик {numFmt.format(maxI)})
          </span>
        </div>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="h-24 w-full cursor-crosshair touch-pan-y"
        role="img"
        aria-label="Динамика кликов и показов по дням"
        onPointerMove={selectFromPointer}
        onPointerDown={selectFromPointer}
        onPointerLeave={() => setActiveIdx(null)}
      >
        <path d={areaI} fill="var(--brand)" fillOpacity="0.14" />
        <path d={lineC} fill="none" stroke="var(--brand)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        {activeIdx !== null && hovered && (
          <>
            <line x1={x(activeIdx)} y1={0} x2={x(activeIdx)} y2={H} stroke="var(--brand)" strokeOpacity="0.35" strokeDasharray="3 3" strokeWidth="1.2" />
            <circle cx={x(activeIdx)} cy={yC(hovered.clicks)} r="3.5" fill="var(--brand)" />
          </>
        )}
      </svg>
      <div className="mt-1 flex justify-between font-mono text-[11px] text-muted-foreground">
        <span>{daily[0].date}</span>
        <span>{daily[daily.length - 1].date}</span>
      </div>
    </div>
  );
}

function CopyBadge({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="inline-flex items-center gap-1.5 rounded-md border bg-muted/60 px-2 py-0.5 font-mono text-xs text-foreground transition-colors hover:bg-muted"
    >
      {value}
      {copied ? <Check className="size-3 text-emerald-600" /> : <Copy className="size-3 text-muted-foreground" />}
    </button>
  );
}

function YandexGuideCard({ access }: { access: AccessInfo }) {
  return (
    <div className="space-y-2 rounded-xl border bg-card p-4 text-xs leading-relaxed text-muted-foreground">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-foreground">Подключить Яндекс Вебмастер</p>
        <a href="https://webmaster.yandex.ru/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline">
          Открыть <ExternalLink className="size-3" />
        </a>
      </div>
      <ol className="list-decimal space-y-1 pl-4">
        <li>Откройте нужный сайт в Яндекс Вебмастере.</li>
        <li>Перейдите в «Настройки» → «Права доступа».</li>
        <li>
          Добавьте логин{" "}
          {access.webmaster ? <CopyBadge value={access.webmaster} /> : <span className="font-medium text-foreground">уточним в Telegram после заявки</span>} и сохраните.
        </li>
      </ol>
    </div>
  );
}

function GoogleGuideCard({ access }: { access: AccessInfo }) {
  return (
    <div className="space-y-2 rounded-xl border bg-card p-4 text-xs leading-relaxed text-muted-foreground">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-foreground">Подключить Google Search Console</p>
        <a href="https://search.google.com/search-console" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline">
          Открыть <ExternalLink className="size-3" />
        </a>
      </div>
      <ol className="list-decimal space-y-1 pl-4">
        <li>Выберите ресурс сайта в Google Search Console.</li>
        <li>Откройте «Настройки» → «Пользователи и разрешения».</li>
        <li>
          Нажмите «Добавить пользователя», укажите{" "}
          {access.gsc ? <CopyBadge value={access.gsc} /> : <span className="font-medium text-foreground">почту пришлём в Telegram</span>} с ролью «Полный доступ» или «Ограниченный».
        </li>
      </ol>
    </div>
  );
}

const EMPTY_SOURCE = (source: "all" | "yandex" | "google"): SeoSource => ({ source, clicks: 0, impressions: 0, ctr: 0, position: 0 });

export function AnalyticsTab({
  report,
  loading = false,
  access,
  site,
  projectName,
  projectId,
  roadmap,
  activity,
  collectionsReady,
  blogReady,
  onNavigate,
  onRoadmapChange,
}: {
  report: SeoReport | null | undefined;
  loading?: boolean;
  access: AccessInfo;
  site?: string;
  projectName?: string | null;
  projectId: number;
  roadmap: Record<string, boolean>;
  activity?: ActivityItem[];
  collectionsReady: boolean;
  blogReady: boolean;
  onNavigate: (tab: AccountTab) => void;
  onRoadmapChange: (next: Record<string, boolean>) => void;
}) {
  const hasData = Boolean(report && Array.isArray(report.sources) && report.sources.length > 0);
  const [latest, setLatest] = useState<AuditRecord | null>(null);
  const [auditKnown, setAuditKnown] = useState(false);
  const [roadmapError, setRoadmapError] = useState("");
  const [savingStep, setSavingStep] = useState(false);
  const tabsRef = useRef<HTMLDivElement>(null);
  const cart = useAccountCart();

  useEffect(() => {
    if (!projectId) return;
    let current = true;
    accGet<{ audits: AuditRecord[] }>("audits", { project_id: projectId })
      .then((result) => {
        if (!current) return;
        setLatest(result.audits[0] ?? null);
        setAuditKnown(true);
      })
      .catch(() => {});
    return () => { current = false; };
  }, [projectId]);

  const yandexSource = useMemo(() => report?.sources?.find((s) => s.source === "yandex") ?? null, [report]);
  const googleSource = useMemo(() => report?.sources?.find((s) => s.source === "google") ?? null, [report]);

  const tabs = useMemo<{ source: "all" | "yandex" | "google"; connected: boolean; data: SeoSource }[]>(() => {
    const valid = report?.sources ?? [];
    const allData = valid.length > 1 ? combineSources(valid) : valid.length === 1 ? { ...valid[0], source: "all" } : EMPTY_SOURCE("all");
    return [
      { source: "all", connected: valid.length > 0, data: allData },
      { source: "yandex", connected: Boolean(yandexSource), data: yandexSource ?? EMPTY_SOURCE("yandex") },
      { source: "google", connected: Boolean(googleSource), data: googleSource ?? EMPTY_SOURCE("google") },
    ];
  }, [report, yandexSource, googleSource]);

  const [srcKey, setSrcKey] = useState<"all" | "yandex" | "google">("all");
  const activeTab = tabs.find((t) => t.source === srcKey) ?? tabs[0];
  const src = activeTab.data;
  const tabHasData = activeTab.connected;

  const quickWins = useMemo(
    () => (src.queries ?? []).filter((q) => q.position > 10 && q.position <= 20).slice(0, 6),
    [src.queries],
  );

  const doneCount = ROADMAP_STEPS.filter((s) => roadmap[s.id]).length;
  const pctDone = Math.round((doneCount / ROADMAP_STEPS.length) * 100);
  const checks = latest?.report?.checks;
  const verified: Record<string, boolean> = {
    access: hasData,
    audit: Boolean(latest),
    llms: checks?.llms === "pass" && checks.jsonld === "pass",
    collections: collectionsReady || Boolean(cart?.items.some((item) => item.projectId === projectId && !item.item.startsWith("service:") && item.ready)),
    blog: blogReady,
  };
  const nextStep = ROADMAP_STEPS.find((step) => !verified[step.id]);

  async function toggleStep(stepId: string) {
    const nextVal = !roadmap[stepId];
    setSavingStep(true);
    setRoadmapError("");
    try {
      await accPost("roadmap_toggle", { project_id: projectId, step_id: stepId, done: nextVal });
      onRoadmapChange({ ...roadmap, [stepId]: nextVal });
    } catch (e) {
      setRoadmapError((e as Error).message);
    } finally {
      setSavingStep(false);
    }
  }

  const sourceLabel = (s: string) =>
    s === "all" ? "Общее" : s === "yandex" ? "Яндекс Вебмастер" : s === "google" ? "Google Search Console" : s;

  const latestPrev = typeof latest?.report?.prevScore === "number" ? latest.report.prevScore : null;
  const latestDiff = latest && latestPrev !== null ? latest.score - latestPrev : null;

  function handleNextStepAction() {
    if (!nextStep) {
      onNavigate("audit");
      return;
    }
    if (nextStep.targetTab) {
      onNavigate(nextStep.targetTab);
      return;
    }
    setSrcKey(!yandexSource ? "yandex" : !googleSource ? "google" : "all");
    tabsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  if (loading && projectId) {
    return (
      <div className="space-y-5" aria-busy="true" aria-label="Загрузка данных проекта">
        <div className="flex items-center gap-2 rounded-xl border bg-card p-5 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin text-brand" />
          Загружаем данные проекта…
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl border bg-card/60" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <section className="rounded-xl border bg-card p-4" aria-labelledby="project-overview">
        <h2 id="project-overview" className="text-lg font-semibold">Сводка проекта</h2>
        {projectId ? (
          <>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
              <div><dt className="text-muted-foreground">Проект</dt><dd className="font-medium">{projectName || site}</dd></div>
              <div><dt className="text-muted-foreground">Данные SEO</dt><dd>{hasData ? (report?.fetchedAt ? new Date(report.fetchedAt).toLocaleDateString("ru-RU") : "Подключены") : "Пока нет данных"}</dd></div>
              <div>
                <dt className="text-muted-foreground">Последний аудит</dt>
                <dd className="flex flex-wrap items-center gap-1.5">
                  {latest ? (
                    <>
                      <span>{latest.score}/100 · {new Date(latest.created_at).toLocaleDateString("ru-RU")}</span>
                      {latestDiff !== null && latestDiff !== 0 && (
                        <span className={cn("text-xs font-medium tabular-nums", latestDiff > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400")}>
                          ({latestDiff > 0 ? `+${latestDiff}` : latestDiff})
                        </span>
                      )}
                    </>
                  ) : auditKnown ? "Аудит ещё не запускали" : "Нет свежего результата"}
                </dd>
              </div>
            </dl>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-sm">
              <p>{nextStep ? <><strong>Следующий шаг</strong><span className="block text-muted-foreground">{nextStep.label}</span></> : "Основные шаги подтверждены."}</p>
              <Button size="sm" variant="outline" onClick={handleNextStepAction}>
                {nextStep ? nextStep.actionLabel : "Открыть аудит"}
              </Button>
            </div>
          </>
        ) : <p className="mt-2 text-sm text-muted-foreground">Добавьте проект, чтобы получить сводку.</p>}
      </section>
      <div ref={tabsRef} className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border bg-muted/50 p-1">
          {tabs.map((t) => (
            <button
              key={t.source}
              type="button"
              onClick={() => setSrcKey(t.source)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                srcKey === t.source ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {sourceLabel(t.source)}
              {t.source !== "all" && !t.connected && (
                <span className="size-1.5 rounded-full bg-amber-500/80" title="Не подключён" />
              )}
            </button>
          ))}
        </div>
        <span className="text-xs text-muted-foreground">
          Сайт: <strong className="font-medium text-foreground">{report?.host || site || "—"}</strong> · за 28 дней
        </span>
      </div>

      {!tabHasData ? (
        srcKey === "yandex" ? (
          <YandexGuideCard access={access} />
        ) : srcKey === "google" ? (
          <GoogleGuideCard access={access} />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            <YandexGuideCard access={access} />
            <GoogleGuideCard access={access} />
          </div>
        )
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border bg-card p-4">
              <p className="text-xs text-muted-foreground">Клики</p>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <p className="text-2xl font-semibold tabular-nums">{numFmt.format(src.clicks)}</p>
                <Delta cur={src.clicks} prev={src.prev?.clicks} />
              </div>
            </div>
            <div className="rounded-xl border bg-card p-4">
              <p className="text-xs text-muted-foreground">Показы</p>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <p className="text-2xl font-semibold tabular-nums">{numFmt.format(src.impressions)}</p>
                <Delta cur={src.impressions} prev={src.prev?.impressions} />
              </div>
            </div>
            <div className="rounded-xl border bg-card p-4">
              <p className="text-xs text-muted-foreground">CTR</p>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <p className="text-2xl font-semibold tabular-nums">{pct(src.ctr)}</p>
                <Delta cur={src.ctr} prev={src.prev?.ctr} ratio />
              </div>
            </div>
            <div className="rounded-xl border bg-card p-4">
              <p className="text-xs text-muted-foreground">Ср. позиция</p>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <p className="text-2xl font-semibold tabular-nums">{pos(src.position)}</p>
                <Delta cur={src.position} prev={src.prev?.position} lowerIsBetter />
              </div>
            </div>
          </div>

          {src.daily && src.daily.length > 1 ? (
            <Sparkline daily={src.daily} />
          ) : (
            <div className="rounded-xl border bg-card p-5 text-center text-xs text-muted-foreground">
              График кликов и показов появится после накопления данных по дням.
            </div>
          )}

          {srcKey === "all" && (!yandexSource || !googleSource) && (
            !yandexSource ? <YandexGuideCard access={access} /> : <GoogleGuideCard access={access} />
          )}
        </>
      )}

      {/* Чеклист запуска (Roadmap 0–100%) + Живая лента работы агентов */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-xl border bg-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-medium">
              <ListChecks className="size-4 text-brand" />
              Чеклист запуска
            </div>
            <span className="font-mono text-xs font-semibold tabular-nums text-brand">{pctDone}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-brand transition-all duration-200" style={{ width: `${pctDone}%` }} />
          </div>
          <ul className="space-y-1.5 pt-1">
            {ROADMAP_STEPS.map((st) => {
              const checked = Boolean(roadmap[st.id]);
              return (
                <li key={st.id} className="flex items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2 text-xs">
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!projectId || savingStep}
                      onChange={() => toggleStep(st.id)}
                      className="size-3.5 shrink-0 accent-brand"
                    />
                    <span className={cn("min-w-0", checked && "text-muted-foreground")}>
                      {st.label}
                      {checked && <span className="block text-[11px]">{verified[st.id] ? "Подтверждено данными проекта" : "Ожидает подтверждения данными"}</span>}
                    </span>
                  </label>
                  {!checked && <OrderButton kind={st.order} label="Заказать" variant="ghost" size="sm" className="h-6 px-2 text-[11px]" />}
                </li>
              );
            })}
          </ul>
          {roadmapError && <p role="alert" className="text-xs text-red-700 dark:text-red-400">{roadmapError}</p>}
        </div>

        <div className="rounded-xl border bg-card p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Activity className="size-4 text-brand" />
            Лента работы агентов
          </div>
          {activity && activity.length > 0 ? (
            <ul className="space-y-2">
              {activity.slice(0, 6).map((ev, idx) => (
                <li key={idx} className="flex items-start justify-between gap-3 rounded-lg border bg-background px-3 py-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-foreground">{ev.text}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{ev.agent}</p>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-muted-foreground">{ev.date}</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex min-h-[150px] flex-col items-center justify-center rounded-lg border border-dashed bg-background p-4 text-center text-xs text-muted-foreground">
              <p>Здесь будет живая лента: публикации статей, обновления sitemap и проверки индексации.</p>
            </div>
          )}
        </div>
      </div>

      {/* Быстрые победы (позиции 11–20) */}
      <div className="rounded-xl border bg-card">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Zap className="size-4 text-amber-500" />
            Быстрые победы (позиции 11⁠–⁠20)
          </div>
          <span className="text-xs text-muted-foreground">Легче всего дотянуть в топ-10</span>
        </div>
        {tabHasData && quickWins.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="px-4 py-2 font-normal">Запрос</th>
                  <th className="px-4 py-2 text-right font-normal">Показы</th>
                  <th className="px-4 py-2 text-right font-normal">Клики</th>
                  <th className="px-4 py-2 text-right font-normal">Позиция</th>
                </tr>
              </thead>
              <tbody>
                {quickWins.map((q) => (
                  <tr key={q.query} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-2 font-medium">{q.query}</td>
                    <td className="px-4 py-2 text-right tabular-nums text-muted-foreground">{numFmt.format(q.impressions)}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{numFmt.format(q.clicks)}</td>
                    <td className="px-4 py-2 text-right font-mono text-xs tabular-nums text-amber-600 dark:text-amber-400">
                      {pos(q.position)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-4 py-5 text-center text-xs text-muted-foreground">
            {tabHasData ? "Нет запросов на позициях 11⁠–⁠20 за последние 28 дней." : "Пока нет данных."}
          </div>
        )}
      </div>

      <div className="rounded-xl border bg-card">
        <div className="border-b px-4 py-3 text-sm font-medium">Топ запросов</div>
        {tabHasData && src.queries && src.queries.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="px-4 py-2.5 font-normal">Запрос</th>
                  <th className="px-4 py-2.5 text-right font-normal">Показы</th>
                  <th className="px-4 py-2.5 text-right font-normal">Клики</th>
                  <th className="px-4 py-2.5 text-right font-normal">Позиция</th>
                </tr>
              </thead>
              <tbody>
                {src.queries.map((q) => (
                  <tr key={q.query} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-2.5 font-medium">{q.query}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">{numFmt.format(q.impressions)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{numFmt.format(q.clicks)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">{pos(q.position)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-4 py-6 text-center text-xs text-muted-foreground">Пока нет данных.</div>
        )}
      </div>
    </div>
  );
}
