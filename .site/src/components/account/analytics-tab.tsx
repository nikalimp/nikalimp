"use client";

import { useState } from "react";
import { Check, ChevronDown, Copy, ExternalLink, TrendingDown, TrendingUp } from "lucide-react";
import { DemoBanner } from "./order-banner";
import { DEMO_SNAPSHOT, numFmt, type AccessInfo, type SeoReport, type SeoSource } from "@/lib/account";
import { cn } from "@/lib/utils";

function pct(v: number): string {
  return `${(v * 100).toFixed(1)}%`;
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
  const good = lowerIsBetter ? diff > 0 : diff > 0;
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

function Sparkline({ daily }: { daily: { date: string; clicks: number; impressions: number }[] }) {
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

  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">Клики и показы за 28 дней</span>
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-brand" /> Клики (пик {numFmt.format(maxC)})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-sm bg-brand/25" /> Показы (пик {numFmt.format(maxI)})
          </span>
        </div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-24 w-full" role="img" aria-label="Динамика кликов и показов по дням">
        <path d={areaI} fill="var(--brand)" fillOpacity="0.14" />
        <path d={lineC} fill="none" stroke="var(--brand)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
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

function AccessGuide({ access }: { access: AccessInfo }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-xl border bg-card">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-sm font-medium hover:bg-accent/40"
      >
        <span>Как выдать доступ к Яндекс Вебмастеру и Google Search Console</span>
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="grid gap-4 border-t p-4 text-xs leading-relaxed text-muted-foreground md:grid-cols-2">
          <div className="space-y-2 rounded-lg border bg-background p-3.5">
            <div className="flex items-center justify-between">
              <p className="font-semibold text-foreground">1. Яндекс Вебмастер</p>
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
          <div className="space-y-2 rounded-lg border bg-background p-3.5">
            <div className="flex items-center justify-between">
              <p className="font-semibold text-foreground">2. Google Search Console</p>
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
        </div>
      )}
    </div>
  );
}

export function AnalyticsTab({
  report,
  access,
  isDemo,
}: {
  report: SeoReport | null | undefined;
  access: AccessInfo;
  isDemo: boolean;
}) {
  const data = report ?? DEMO_SNAPSHOT.analytics!;
  const [srcIdx, setSrcIdx] = useState(0);
  const src: SeoSource | undefined = data.sources[srcIdx] ?? data.sources[0];

  return (
    <div className="space-y-5">
      {isDemo && (
        <DemoBanner
          title="Аналитика вашего сайта ещё не подключена"
          description="Ниже показан пример дашборда на данных nikalimp.ru. Выдайте доступ к Вебмастеру и Search Console — данные будут обновляться автоматически раз в сутки."
          kind="analytics"
          cta="Подключить аналитику"
        />
      )}

      <AccessGuide access={access} />

      {src && (
        <div className={cn("space-y-5", isDemo && "opacity-75")}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-lg border bg-muted/50 p-1">
              {data.sources.map((s, i) => (
                <button
                  key={s.source}
                  type="button"
                  onClick={() => setSrcIdx(i)}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                    i === srcIdx ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {s.source === "yandex" ? "Яндекс Вебмастер" : s.source === "google" ? "Google Search Console" : s.source}
                </button>
              ))}
            </div>
            <span className="text-xs text-muted-foreground">
              Сайт: <strong className="font-medium text-foreground">{data.host}</strong> · за 28 дней к прошлым 28
            </span>
          </div>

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

          {src.daily && src.daily.length > 1 && <Sparkline daily={src.daily} />}

          {src.queries && src.queries.length > 0 && (
            <div className="rounded-xl border bg-card">
              <div className="border-b px-4 py-3 text-sm font-medium">Топ запросов</div>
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
            </div>
          )}
        </div>
      )}
    </div>
  );
}
