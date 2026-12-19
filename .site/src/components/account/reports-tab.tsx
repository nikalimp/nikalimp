"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ExternalLink,
  FileBarChart2,
  Globe,
  Layers,
  Loader2,
  Printer,
  RefreshCw,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import {
  accGet,
  accPost,
  numFmt,
  type AccountProject,
  type MasterReport,
  type ProjectReport,
} from "@/lib/account";
import { cn } from "@/lib/utils";
import { AdminZone } from "./zones";

type ReportsResponse = {
  reports: ProjectReport[];
  masterReports: MasterReport[];
  isMasterAdmin: boolean;
};

type GenerateResponse = {
  report: ProjectReport | MasterReport;
  reports?: ProjectReport[];
  masterReports?: MasterReport[];
};

const SOURCE_LABELS: Record<"weekly" | "monthly" | "live", string> = {
  weekly: "Воскресный отчёт",
  monthly: "Месячный аудит",
  live: "Сформирован в кабинете",
};

function formatDate(raw: string): string {
  if (!raw) return "—";
  const d = new Date(raw.includes("T") ? raw : `${raw}T00:00:00`);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function formatDateTime(raw: string): string {
  if (!raw) return "—";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function DeltaBadge({ cur, prev }: { cur: number; prev?: number | null }) {
  if (prev === undefined || prev === null) return null;
  if (prev === 0 && cur === 0) return null;
  if (prev === 0) {
    return (
      <span className="inline-flex items-center gap-0.5 text-xs font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
        <TrendingUp className="size-3" />+{numFmt.format(cur)}
      </span>
    );
  }
  const diffPct = ((cur - prev) / prev) * 100;
  if (Math.abs(diffPct) < 0.5) return null;
  const good = diffPct > 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 text-xs font-medium tabular-nums",
        good ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400",
      )}
    >
      {good ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
      {good ? "+" : ""}
      {Math.round(diffPct)}%
    </span>
  );
}

function PairCell({ cur, prev }: { cur?: number | null; prev?: number | null }) {
  if (cur === undefined || cur === null) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="inline-flex items-center gap-1.5 tabular-nums">
      <span className="font-medium text-foreground">{numFmt.format(cur)}</span>
      {prev !== undefined && prev !== null && (
        <span className="text-xs text-muted-foreground">/ {numFmt.format(prev)}</span>
      )}
      {prev !== undefined && prev !== null && <DeltaBadge cur={cur} prev={prev} />}
    </span>
  );
}

function PageSpeedBadge({ score, url }: { score?: number | null; url?: string | null }) {
  if (score === undefined || score === null) {
    return url ? (
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1 text-xs text-muted-foreground underline decoration-border underline-offset-2 hover:text-foreground"
      >
        без оценки <ExternalLink className="size-3" />
      </a>
    ) : (
      <span className="text-xs text-muted-foreground">—</span>
    );
  }
  const tone =
    score >= 90
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
      : score >= 70
        ? "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
        : "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-400";
  const badge = (
    <span className={cn("inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold tabular-nums", tone)}>
      {score}
      {url && <ExternalLink className="size-3 opacity-70 print:hidden" />}
    </span>
  );
  return url ? (
    <a href={url} target="_blank" rel="noreferrer" className="hover:opacity-85">
      {badge}
    </a>
  ) : (
    badge
  );
}

function ReportHeader({
  title,
  subtitle,
  period,
  prevPeriod,
  source,
  createdAt,
}: {
  title: string;
  subtitle: string;
  period: string;
  prevPeriod?: string;
  source: "weekly" | "monthly" | "live";
  createdAt: string;
}) {
  return (
    <div className="flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-brand-bg px-2 py-0.5 text-xs font-semibold text-brand">
            nikalimp.ru
          </span>
          <span className="inline-flex items-center rounded-md border bg-muted/60 px-2 py-0.5 text-xs text-muted-foreground">
            {SOURCE_LABELS[source] ?? source}
          </span>
        </div>
        <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
      </div>
      <div className="flex flex-col gap-1 text-xs text-muted-foreground sm:items-end">
        <div className="font-medium text-foreground">Период: {period}</div>
        {prevPeriod && <div>Сравнение с {prevPeriod}</div>}
        <div>Сформирован: {formatDateTime(createdAt)}</div>
      </div>
    </div>
  );
}

function ProjectReportView({ report }: { report: ProjectReport }) {
  const google = report.seo?.google ?? null;
  const yandex = report.seo?.yandex ?? null;
  const bing = report.seo?.bing ?? null;
  const botsAllowed = report.health.bots.filter((b) => b.allowed).length;
  const botsTotal = report.health.bots.length;

  return (
    <article className="report-sheet space-y-6 rounded-xl border bg-card p-5 sm:p-7">
      <ReportHeader
        title={report.projectName}
        subtitle={`Отчёт по сайту ${report.host}`}
        period={report.period}
        prevPeriod={report.prevPeriod}
        source={report.source}
        createdAt={report.createdAt}
      />

      {report.signals && report.signals.length > 0 && (
        <section className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground">
            <AlertTriangle className="size-4 text-amber-600 dark:text-amber-400" />
            Требует внимания
          </div>
          <ul className="space-y-1.5 text-sm text-foreground/90">
            {report.signals.map((sig, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-amber-500" />
                <span>{sig}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {report.summary.length > 0 && (
        <section className="space-y-1.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Итог периода</h3>
          <div className="space-y-1 text-sm leading-relaxed text-foreground/90">
            {report.summary.map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>
        </section>
      )}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-lg border bg-background/60 p-4">
          <div className="text-xs text-muted-foreground">Клики · Google</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tabular-nums">
              {google ? numFmt.format(google.clicks) : "—"}
            </span>
            {google && <DeltaBadge cur={google.clicks} prev={google.prevClicks} />}
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">
            {google ? (google.prevClicks !== null && google.prevClicks !== undefined ? `Было ${numFmt.format(google.prevClicks)} (${google.periodLabel})` : google.periodLabel) : "Нет данных"}
          </div>
        </div>

        <div className="rounded-lg border bg-background/60 p-4">
          <div className="text-xs text-muted-foreground">Клики · Яндекс</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tabular-nums">
              {yandex ? numFmt.format(yandex.clicks) : "—"}
            </span>
            {yandex && <DeltaBadge cur={yandex.clicks} prev={yandex.prevClicks} />}
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">
            {yandex ? (yandex.prevClicks !== null && yandex.prevClicks !== undefined ? `Было ${numFmt.format(yandex.prevClicks)} (${yandex.periodLabel})` : yandex.periodLabel) : "Нет данных"}
          </div>
        </div>

        {bing && (
          <div className="rounded-lg border bg-background/60 p-4">
            <div className="text-xs text-muted-foreground">Клики · Bing</div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-semibold tabular-nums">{numFmt.format(bing.clicks)}</span>
              <DeltaBadge cur={bing.clicks} prev={bing.prevClicks} />
            </div>
            <div className="mt-1 text-[11px] text-muted-foreground">
              {bing.prevClicks !== null && bing.prevClicks !== undefined ? `Было ${numFmt.format(bing.prevClicks)} (${bing.periodLabel})` : bing.periodLabel}
            </div>
          </div>
        )}

        <div className="rounded-lg border bg-background/60 p-4">
          <div className="text-xs text-muted-foreground">{report.leads?.label || "Заявки с сайта"}</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tabular-nums">
              {report.leads ? numFmt.format(report.leads.count) : "—"}
            </span>
            {report.leads && <DeltaBadge cur={report.leads.count} prev={report.leads.prevCount} />}
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">
            {report.leads
              ? report.leads.prevCount !== null && report.leads.prevCount !== undefined
                ? `Было ${numFmt.format(report.leads.prevCount)}`
                : report.leads.periodLabel || "За неделю"
              : "Цель не настроена"}
          </div>
        </div>

        <div className="rounded-lg border bg-background/60 p-4">
          <div className="text-xs text-muted-foreground">Публикации</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tabular-nums">
              {report.publications ? numFmt.format(report.publications.count) : "—"}
            </span>
            {report.publications && <DeltaBadge cur={report.publications.count} prev={report.publications.prevCount} />}
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">
            {report.publications && report.publications.prevCount !== null && report.publications.prevCount !== undefined
              ? `Прошлая неделя: ${numFmt.format(report.publications.prevCount)}`
              : "Статьи блога"}
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <ShieldCheck className="size-4 text-brand" />
          Здоровье сайта и доступ для нейросетей
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border p-3.5">
            <div className="text-xs text-muted-foreground">Главная страница</div>
            <div className="mt-1 flex items-center gap-1.5 text-sm font-medium">
              {report.health.homeStatus === 200 ? (
                <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <AlertTriangle className="size-4 text-red-600 dark:text-red-400" />
              )}
              HTTP {report.health.homeStatus || "—"}
            </div>
          </div>

          <div className="rounded-lg border p-3.5">
            <div className="text-xs text-muted-foreground">ИИ-боты и robots.txt</div>
            <div className="mt-1 flex items-center gap-1.5 text-sm font-medium">
              <Bot className="size-4 text-brand" />
              {botsTotal > 0 ? `${botsAllowed} из ${botsTotal} открыты` : `robots.txt: ${report.health.robotsStatus || "—"}`}
            </div>
          </div>

          <div className="rounded-lg border p-3.5">
            <div className="text-xs text-muted-foreground">Форма заявок</div>
            <div className="mt-1 text-sm font-medium">{report.health.formStatus || "Не проверялась"}</div>
          </div>

          <div className="rounded-lg border p-3.5">
            <div className="text-xs text-muted-foreground">PageSpeed mobile</div>
            <div className="mt-1">
              <PageSpeedBadge score={report.health.pagespeedMobile} url={report.health.pagespeedUrl} />
            </div>
          </div>
        </div>

        {report.health.bots.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {report.health.bots.map((bot) => (
              <span
                key={bot.agent}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs",
                  bot.allowed
                    ? "border-emerald-500/25 bg-emerald-500/5 text-foreground"
                    : "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-400",
                )}
              >
                <span className={cn("size-1.5 rounded-full", bot.allowed ? "bg-emerald-500" : "bg-red-500")} />
                {bot.agent} · {bot.status || "err"}
              </span>
            ))}
          </div>
        )}
      </section>

      {report.publications && report.publications.items.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold">Вышедшие статьи</h3>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Дата</th>
                  <th className="px-3.5 py-2.5 font-medium">Статья</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">Клики</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">Показы</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {report.publications.items.map((item, i) => (
                  <tr key={i} className="hover:bg-muted/20">
                    <td className="whitespace-nowrap px-3.5 py-2.5 text-xs tabular-nums text-muted-foreground">
                      {formatDate(item.date)}
                    </td>
                    <td className="px-3.5 py-2.5 font-medium">
                      {item.url ? (
                        <a
                          href={item.url.startsWith("http") ? item.url : `https://${report.host}${item.url}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 hover:text-brand"
                        >
                          {item.title}
                          <ExternalLink className="size-3 shrink-0 opacity-60 print:hidden" />
                        </a>
                      ) : (
                        item.title
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 text-right tabular-nums">
                      {item.clicks !== null && item.clicks !== undefined ? numFmt.format(item.clicks) : "—"}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 text-right tabular-nums text-muted-foreground">
                      {item.impressions !== null && item.impressions !== undefined ? numFmt.format(item.impressions) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {report.notes && report.notes.length > 0 && (
        <section className="border-t pt-4 text-xs text-muted-foreground">
          {report.notes.map((n, i) => (
            <p key={i}>{n}</p>
          ))}
        </section>
      )}
    </article>
  );
}

function MasterReportView({ report }: { report: MasterReport }) {
  const totalSites = report.rows.length;
  const healthySites = report.rows.filter((r) => r.homeStatus === 200).length;
  const totalGoogle = report.rows.reduce((sum, r) => sum + (r.googleClicks?.cur ?? 0), 0);
  const totalYandex = report.rows.reduce((sum, r) => sum + (r.yandexClicks?.cur ?? 0), 0);
  const totalLeads = report.rows.reduce((sum, r) => sum + (r.leads?.cur ?? 0), 0);
  const totalPubs = report.rows.reduce((sum, r) => sum + (r.publications?.cur ?? 0), 0);
  const has28d = report.rows.some((r) => r.summary28d && (r.summary28d.googleCur !== null || r.summary28d.yandexCur !== null));

  return (
    <article className="report-sheet space-y-6 rounded-xl border bg-card p-5 sm:p-7">
      <ReportHeader
        title="Мастер-отчёт · Все проекты"
        subtitle="Сводка здоровья, поискового трафика, заявок и контент-завода"
        period={report.period}
        prevPeriod={report.prevPeriod}
        source={report.source}
        createdAt={report.createdAt}
      />

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-lg border bg-background/60 p-4">
          <div className="text-xs text-muted-foreground">Доступность сайтов</div>
          <div className="mt-1.5 text-2xl font-semibold tabular-nums">
            {healthySites} / {totalSites}
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">HTTP 200 на главной</div>
        </div>
        <div className="rounded-lg border bg-background/60 p-4">
          <div className="text-xs text-muted-foreground">Клики за период</div>
          <div className="mt-1.5 text-2xl font-semibold tabular-nums">{numFmt.format(totalGoogle + totalYandex)}</div>
          <div className="mt-1 text-[11px] text-muted-foreground">
            Google {numFmt.format(totalGoogle)} · Яндекс {numFmt.format(totalYandex)}
          </div>
        </div>
        <div className="rounded-lg border bg-background/60 p-4">
          <div className="text-xs text-muted-foreground">Заявки с сайтов</div>
          <div className="mt-1.5 text-2xl font-semibold tabular-nums">{numFmt.format(totalLeads)}</div>
          <div className="mt-1 text-[11px] text-muted-foreground">По целям Метрики</div>
        </div>
        <div className="rounded-lg border bg-background/60 p-4">
          <div className="text-xs text-muted-foreground">Вышло статей</div>
          <div className="mt-1.5 text-2xl font-semibold tabular-nums">{numFmt.format(totalPubs)}</div>
          <div className="mt-1 text-[11px] text-muted-foreground">Контент-завод за неделю</div>
        </div>
      </section>

      {report.signals.length > 0 && (
        <section className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground">
            <AlertTriangle className="size-4 text-amber-600 dark:text-amber-400" />
            Сигналы недели
          </div>
          <ul className="space-y-1.5 text-sm text-foreground/90">
            {report.signals.map((sig, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-amber-500" />
                <span>{sig}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <ShieldCheck className="size-4 text-brand" />
            Здоровье сайтов
          </h3>
          <p className="text-xs text-muted-foreground">{report.healthSummary}</p>
        </div>
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
              <tr>
                <th className="px-3.5 py-2.5 font-medium">Проект</th>
                <th className="px-3.5 py-2.5 font-medium">Статус и ИИ-боты</th>
                <th className="px-3.5 py-2.5 font-medium">Форма заявок</th>
                <th className="px-3.5 py-2.5 text-right font-medium">PageSpeed mobile</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {report.rows.map((row) => (
                <tr key={row.host} className="hover:bg-muted/20">
                  <td className="px-3.5 py-2.5">
                    <div className="font-medium text-foreground">{row.projectName}</div>
                    <div className="text-xs text-muted-foreground">{row.host}</div>
                  </td>
                  <td className="px-3.5 py-2.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                      {row.homeStatus === 200 && row.botsOk ? (
                        <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <AlertTriangle className="size-3.5 text-amber-600 dark:text-amber-400" />
                      )}
                      HTTP {row.homeStatus || "—"} · {row.botsOk ? "боты OK" : "есть блокировки"}
                    </span>
                  </td>
                  <td className="px-3.5 py-2.5 text-xs text-muted-foreground">{row.formStatus}</td>
                  <td className="px-3.5 py-2.5 text-right">
                    <PageSpeedBadge score={row.pagespeedMobile} url={row.pagespeedUrl} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <FileBarChart2 className="size-4 text-brand" />
          Недельная аналитика (текущая / прошлая)
        </h3>
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
              <tr>
                <th className="px-3.5 py-2.5 font-medium">Проект</th>
                <th className="px-3.5 py-2.5 font-medium">Статьи</th>
                <th className="px-3.5 py-2.5 font-medium">Google</th>
                <th className="px-3.5 py-2.5 font-medium">Яндекс</th>
                <th className="px-3.5 py-2.5 font-medium">Заявки</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {report.rows.map((row) => (
                <tr key={row.host} className="hover:bg-muted/20">
                  <td className="px-3.5 py-2.5 font-medium text-foreground">{row.projectName}</td>
                  <td className="whitespace-nowrap px-3.5 py-2.5">
                    <PairCell cur={row.publications?.cur} prev={row.publications?.prev} />
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-2.5">
                    <PairCell cur={row.googleClicks?.cur} prev={row.googleClicks?.prev} />
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-2.5">
                    <PairCell cur={row.yandexClicks?.cur} prev={row.yandexClicks?.prev} />
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-2.5">
                    <PairCell cur={row.leads?.cur} prev={row.leads?.prev} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {has28d && (
        <section className="space-y-3">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="text-sm font-semibold">Сводка 28 дней к предыдущим 28 дням</h3>
            {report.summary28dLabel && <p className="text-xs text-muted-foreground">{report.summary28dLabel}</p>}
          </div>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Проект</th>
                  <th className="px-3.5 py-2.5 font-medium">Google (28 дн / пред.)</th>
                  <th className="px-3.5 py-2.5 font-medium">Яндекс (28 дн / пред.)</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {report.rows
                  .filter((r) => r.summary28d && (r.summary28d.googleCur !== null || r.summary28d.yandexCur !== null))
                  .map((row) => (
                    <tr key={row.host} className="hover:bg-muted/20">
                      <td className="px-3.5 py-2.5 font-medium">{row.projectName}</td>
                      <td className="whitespace-nowrap px-3.5 py-2.5">
                        <PairCell cur={row.summary28d?.googleCur} prev={row.summary28d?.googlePrev} />
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5">
                        <PairCell cur={row.summary28d?.yandexCur} prev={row.summary28d?.yandexPrev} />
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {report.passportDiffs && report.passportDiffs.length > 0 && (
        <section className="space-y-2 border-t pt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Расхождения паспортов</h3>
          <ul className="space-y-1 text-xs text-muted-foreground">
            {report.passportDiffs.map((d, i) => (
              <li key={i}>• {d}</li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}

export function ReportsTab({
  project,
  isMasterAdmin: initialMasterAdmin = false,
}: {
  project: AccountProject | null;
  isMasterAdmin?: boolean;
}) {
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [isMasterAdmin, setIsMasterAdmin] = useState(initialMasterAdmin);
  const [scope, setScope] = useState<"project" | "master">("project");
  const [projectReports, setProjectReports] = useState<ProjectReport[]>([]);
  const [masterReports, setMasterReports] = useState<MasterReport[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const q = project ? `&project_id=${project.id}` : "";
      const res = await accGet<ReportsResponse>(`reports${q}`);
      setProjectReports(res.reports ?? []);
      setMasterReports(res.masterReports ?? []);
      setIsMasterAdmin(Boolean(res.isMasterAdmin));
      if (!project && res.isMasterAdmin) {
        setScope("master");
      }
    } catch (e) {
      toast({ title: "Не удалось загрузить отчёты", description: e instanceof Error ? e.message : "Попробуйте позже" });
    } finally {
      setLoading(false);
    }
  }, [project]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const activeList = scope === "master" ? masterReports : projectReports;
  const activeReport = activeList.find((r) => r.id === selectedId) ?? activeList[0] ?? null;

  useEffect(() => {
    setSelectedId(activeList[0]?.id ?? "");
  }, [scope, project?.id, activeList.length]);

  async function handleGenerate() {
    if (scope === "project" && !project) {
      toast({ title: "Выберите проект", description: "Сначала добавьте сайт в список проектов." });
      return;
    }
    setGenerating(true);
    try {
      const res = await accPost<GenerateResponse>("report_generate", {
        scope,
        project_id: project?.id ?? 0,
      });
      if (scope === "master" && res.masterReports) {
        setMasterReports(res.masterReports);
        setSelectedId(res.report.id);
      } else if (res.reports) {
        setProjectReports(res.reports);
        setSelectedId(res.report.id);
      }
      toast({
        title: scope === "master" ? "Мастер-отчёт сформирован" : "Отчёт сформирован",
        description: "Свежая проверка сайта и данные снимка сохранены в историю.",
      });
    } catch (e) {
      toast({
        title: "Не удалось сформировать отчёт",
        description: e instanceof Error ? e.message : "Попробуйте позже",
      });
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="space-y-5">
      {isMasterAdmin && (
        <AdminZone className="print:hidden" bodyClassName="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
          <p className="text-sm text-muted-foreground">Мастер-отчёт собирает данные по всем проектам студии.</p>
          <div className="inline-flex rounded-lg border bg-muted/50 p-0.5" role="tablist" aria-label="Тип отчётов">
              <button
                type="button"
                role="tab"
                aria-selected={scope === "project"}
                onClick={() => setScope("project")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                  scope === "project" ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Globe className="size-3.5" />
                Проект
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={scope === "master"}
                onClick={() => setScope("master")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                  scope === "master" ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Layers className="size-3.5" />
                Мастер-отчёт
              </button>
            </div>
        </AdminZone>
      )}

      <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          {activeList.length > 0 && (
            <select
              aria-label="Выбрать дату отчёта"
              value={activeReport?.id ?? ""}
              onChange={(e) => setSelectedId(e.target.value)}
              className="h-8 rounded-md border bg-background px-2.5 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {activeList.map((item) => (
                <option key={item.id} value={item.id}>
                  {formatDate(item.date)} · {SOURCE_LABELS[item.source] ?? item.source}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" onClick={handleGenerate} disabled={generating}>
            {generating ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
            {generating ? "Формируем…" : "Сформировать отчёт"}
          </Button>
          {activeReport && (
            <Button type="button" size="sm" variant="outline" onClick={() => window.print()}>
              <Printer className="size-3.5" />
              Скачать PDF
            </Button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex min-h-[260px] flex-col items-center justify-center gap-2 rounded-xl border bg-card text-sm text-muted-foreground">
          <Loader2 className="size-5 animate-spin text-brand" />
          Загружаем отчёты…
        </div>
      ) : !activeReport ? (
        <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 rounded-xl border bg-card p-6 text-center">
          <FileBarChart2 className="size-8 text-muted-foreground/60" />
          <div>
            <p className="font-medium text-foreground">Отчётов пока нет</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Нажмите «Сформировать отчёт», чтобы прямо сейчас проверить доступность сайта, ИИ-ботов и собрать цифры из последнего снимка. По воскресеньям система добавляет сюда полный отчёт автоматически.
            </p>
          </div>
          <Button type="button" size="sm" onClick={handleGenerate} disabled={generating}>
            {generating ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
            Сформировать первый отчёт
          </Button>
        </div>
      ) : scope === "master" ? (
        <MasterReportView report={activeReport as MasterReport} />
      ) : (
        <ProjectReportView report={activeReport as ProjectReport} />
      )}
    </div>
  );
}
