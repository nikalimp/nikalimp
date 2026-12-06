"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, ArrowRight, Check, Clock, Copy, Globe, Loader2, RefreshCw, Search, Sparkles, TrendingDown, TrendingUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OrderButton } from "./order-banner";
import { ProjectFavicon } from "./project-favicon";
import { ProjectForm } from "./project-form";
import { audit, priorities, score, type Status } from "@/lib/audit";
import { accGet, accPost, type AccountProject, type AuditRecord } from "@/lib/account";
import { cn } from "@/lib/utils";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const tone = (n: number) =>
  n >= 80 ? "text-emerald-600 dark:text-emerald-400" : n >= 50 ? "text-amber-600 dark:text-amber-400" : "text-red-600 dark:text-red-400";

function fmtDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString("ru-RU", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  } catch {
    return iso.slice(0, 10);
  }
}

function fmtShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric" });
  } catch {
    return iso.slice(0, 10);
  }
}

function formatAuditMarkdown(record: AuditRecord): string {
  const lines: string[] = [
    `# Аудит сайта ${record.url}`,
    `Обновлено: ${fmtDate(record.created_at)}`,
    `Общая оценка: ${record.score} / 100${typeof record.report?.prevScore === "number" ? ` (прошлая: ${record.report.prevScore} / 100)` : ""}`,
  ];
  if (record.report?.sections?.length) {
    lines.push("", "## Разделы");
    for (const s of record.report.sections) lines.push(`- ${s.label}: ${s.score} / 100`);
  }
  if (record.summary) {
    lines.push("", "## Краткий вывод ИИ", record.summary);
  }
  if (record.report?.top?.length) {
    lines.push("", "## Исправить в первую очередь");
    for (const item of record.report.top) {
      const mark = item.status === "fail" ? "[Критично]" : "[Внимание]";
      lines.push(`- ${mark} ${item.title}: ${item.detail}${item.value ? ` (${item.value})` : ""}`);
    }
  }
  if (record.report?.groups?.length) {
    lines.push("", "## Группы проверок");
    for (const g of record.report.groups) {
      lines.push(`- ${g.title}: ок ${g.pass}, внимание ${g.warn}, ошибок ${g.fail}`);
    }
  }
  return lines.join("\n");
}

export function AuditTab({
  project,
  requestedSite,
  categories,
  onProjectAdded,
  onOpenGeo,
}: {
  project: AccountProject | null;
  requestedSite: string;
  categories: Record<string, string>;
  onProjectAdded: (projects: AccountProject[], selectId: number) => void;
  onOpenGeo?: () => void;
}) {
  const [running, setRunning] = useState(false);
  const [loading, setLoading] = useState(Boolean(project?.id));
  const [error, setError] = useState("");
  const [active, setActive] = useState<AuditRecord | null>(null);
  const [nextAllowedAt, setNextAllowedAt] = useState<string | null>(null);
  const [summaryEnabled, setSummaryEnabled] = useState(false);
  const [summaryBusy, setSummaryBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  async function loadLatest(projectId?: number) {
    if (!projectId) {
      setActive(null);
      setNextAllowedAt(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await accGet<{ audits: AuditRecord[]; nextAllowedAt?: string | null; summaryEnabled: boolean }>(
        "audits",
        { project_id: projectId, mode: "seo" },
      );
      const latest = res.audits[0] ?? null;
      setActive(latest);
      setSummaryEnabled(res.summaryEnabled);
      if (res.nextAllowedAt !== undefined) {
        setNextAllowedAt(res.nextAllowedAt);
      } else if (latest?.created_at) {
        const nextTs = new Date(latest.created_at).getTime() + WEEK_MS;
        setNextAllowedAt(nextTs > Date.now() ? new Date(nextTs).toISOString() : null);
      } else {
        setNextAllowedAt(null);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadLatest(project?.id);
  }, [project?.id]);

  const cooldownActive = Boolean(nextAllowedAt && new Date(nextAllowedAt).getTime() > Date.now());
  const prevScore = typeof active?.report?.prevScore === "number" ? active.report.prevScore : null;
  const scoreDiff = active && prevScore !== null ? active.score - prevScore : null;

  async function runAudit() {
    if (!project || cooldownActive) return;
    setRunning(true);
    setError("");
    try {
      const r = await fetch("/api/audit.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: project.url, fresh: Boolean(active) }),
      });
      const d = await r.json().catch(() => ({ error: "Сервер проверки не ответил" }));
      if (!r.ok || !d.ok) throw new Error(d.error || "Не удалось проверить сайт");

      const siteGroups = audit(d.facts, "site");
      const seoGroups = audit(d.facts, "seo");
      const allGroups = [...siteGroups, ...seoGroups];
      const currentChecks = allGroups.flatMap((group) => group.checks);

      const sections = [
        { label: "Техника", score: score(siteGroups) },
        { label: "SEO", score: score(seoGroups) },
      ];
      const total = Math.round(sections.reduce((s, x) => s + x.score, 0) / sections.length);

      const seen = new Set<string>();
      const top = priorities(allGroups, 12)
        .filter((c) => {
          const k = c.title.toLowerCase();
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        })
        .slice(0, 8)
        .map((c) => ({ id: c.id, title: c.title, detail: c.fix || c.why, status: c.status, value: c.value }));

      const verification = active?.report?.top?.map((item) => {
        const result = currentChecks.find((check) => item.id ? check.id === item.id : check.title === item.title);
        return { title: item.title, status: result?.status ?? "unknown", value: result?.value };
      });

      const counts = allGroups
        .flatMap((g) => g.checks)
        .reduce((acc, c) => ({ ...acc, [c.status]: (acc[c.status] ?? 0) + 1 }), {} as Record<Status, number>);

      const compactGroups = allGroups.map((g) => {
        const pass = g.checks.filter((c) => c.status === "pass").length;
        const warn = g.checks.filter((c) => c.status === "warn").length;
        const fail = g.checks.filter((c) => c.status === "fail").length;
        return { title: g.title, score: score([g]), pass, warn, fail };
      });

      await accPost<{ id: number }>("audit_save", {
        project_id: project.id,
        mode: "seo",
        score: total,
        report: {
          ...(active ? { prevScore: active.score } : {}),
          counts,
          sections,
          top,
          groups: compactGroups,
          verification,
          checks: Object.fromEntries(currentChecks.map(({ id, status }) => [id, status])),
        },
      });

      await loadLatest(project.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRunning(false);
    }
  }

  async function requestSummary(id: number) {
    setSummaryBusy(true);
    setError("");
    try {
      const res = await accPost<{ summary: string }>("audit_summary", { id });
      setActive((prev) => (prev && prev.id === id ? { ...prev, summary: res.summary } : prev));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSummaryBusy(false);
    }
  }

  async function copyReport() {
    if (!active) return;
    try {
      await navigator.clipboard.writeText(formatAuditMarkdown(active));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Не удалось скопировать отчёт в буфер обмена.");
    }
  }

  if (!project) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border bg-card p-6 text-center">
        <span className="mx-auto mb-3 flex size-10 items-center justify-center rounded-lg border bg-background text-muted-foreground">
          <Globe className="size-5" />
        </span>
        <h2 className="text-base font-semibold">Добавьте сайт в проекты</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Аудит запускается по добавленному проекту. Бесплатно можно добавить до 2 сайтов — потом их можно переключать в меню слева.
        </p>
        <div className="mt-4">
          <ProjectForm suggestedUrl={requestedSite} categories={categories} onAdded={onProjectAdded} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {requestedSite && (
        <p className="rounded-xl border bg-card p-4 text-sm">
          <strong className="break-all">{requestedSite}</strong> нужно добавить через меню проектов, чтобы запустить проверку этого сайта.
        </p>
      )}
      <div className="flex flex-col gap-4 rounded-xl border bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ProjectFavicon host={project.host} className="size-4.5" />
            <h2 className="text-base font-semibold">{project.host}</h2>
          </div>
          <p className="text-xs text-muted-foreground">
            Технический и SEO-аудит за 10 секунд. Хранится последний результат проверки, обновление доступно раз в неделю.
          </p>
          {cooldownActive && nextAllowedAt && (
            <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock className="size-3.5 text-brand" />
              Следующий запуск доступен с {fmtShortDate(nextAllowedAt)}
            </p>
          )}
        </div>
        <Button type="button" disabled={running || loading || cooldownActive} onClick={runAudit} className="h-10 shrink-0">
          {running ? <Loader2 className="size-4 animate-spin" /> : active ? <RefreshCw className="size-4" /> : <Search className="size-4" />}
          {running ? "Проверяем…" : active ? "Обновить аудит" : "Запустить аудит"}
        </Button>
      </div>

      {error && (
        <p className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}

      {loading && !active && (
        <div className="flex items-center justify-center rounded-xl border bg-card p-10 text-xs text-muted-foreground">
          <Loader2 className="mr-2 size-4 animate-spin" />
          Загружаем последний аудит…
        </div>
      )}

      {active && (
        <div className="space-y-4 rounded-xl border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
            <div>
              <p className="text-sm font-semibold">{active.url}</p>
              <p className="mt-1 text-xs text-muted-foreground">Обновлено: {fmtDate(active.created_at)}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-baseline gap-2">
                <div>
                  <span className={cn("text-3xl font-semibold tabular-nums", tone(active.score))}>{active.score}</span>
                  <span className="text-xs text-muted-foreground"> / 100</span>
                </div>
                {scoreDiff !== null && scoreDiff !== 0 && (
                  <span
                    className={cn(
                      "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums",
                      scoreDiff > 0
                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                        : "bg-red-500/10 text-red-700 dark:text-red-400",
                    )}
                    title={`Прошлая проверка: ${prevScore}/100`}
                  >
                    {scoreDiff > 0 ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
                    {scoreDiff > 0 ? `+${scoreDiff}` : scoreDiff}
                  </span>
                )}
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => void copyReport()}>
                {copied ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
                {copied ? "Скопировано" : "Копировать отчёт"}
              </Button>
            </div>
          </div>

          {active.report?.sections && active.report.sections.length > 0 && (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {active.report.sections.map((s) => (
                <div key={s.label} className="rounded-lg border bg-background px-3.5 py-2.5">
                  <p className="text-[11px] text-muted-foreground">{s.label}</p>
                  <p className={cn("mt-0.5 text-lg font-semibold tabular-nums", tone(s.score))}>{s.score} / 100</p>
                </div>
              ))}
            </div>
          )}

          {active.summary ? (
            <div className="rounded-lg border border-brand/30 bg-brand-bg/40 p-4 text-sm leading-relaxed">
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-brand">
                <Sparkles className="size-3.5" /> Краткий вывод ИИ
              </p>
              <p className="whitespace-pre-line text-xs leading-relaxed text-foreground">{active.summary}</p>
            </div>
          ) : summaryEnabled ? (
            <div className="flex items-center justify-between gap-3 rounded-lg border bg-muted/40 px-4 py-3">
              <span className="text-xs text-muted-foreground">Получите короткое резюме и 3 приоритетных шага под вашу цель.</span>
              <Button type="button" size="sm" variant="outline" disabled={summaryBusy} onClick={() => requestSummary(active.id)}>
                {summaryBusy ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
                Краткий вывод ИИ
              </Button>
            </div>
          ) : null}

          {Boolean(active.report?.verification?.length) && (
            <section>
              <h3 className="mb-2 text-sm font-semibold">Проверка исправлений</h3>
              <ul className="divide-y rounded-lg border bg-background px-3 text-sm">
                {active.report?.verification?.map((item) => (
                  <li key={item.title} className="py-2">
                    <p>{item.title}</p>
                    <p className={cn("text-xs", item.status === "pass" ? "text-brand" : "text-muted-foreground")}>
                      {item.status === "pass" ? "Исправлено" : item.status === "warn" || item.status === "fail" ? "Требует внимания" : "Результат пока не подтверждён"}
                      {item.value && ` · ${item.value}`}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {active.report?.top && active.report.top.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Исправьте в первую очередь
              </h3>
              <ul className="space-y-2">
                {active.report.top.map((item, idx) => (
                  <li key={item.id ?? idx} className="flex items-start gap-2.5 rounded-lg border bg-background p-3 text-xs">
                    {item.status === "fail" ? (
                      <X className="mt-0.5 size-4 shrink-0 text-red-600 dark:text-red-400" />
                    ) : (
                      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    )}
                    <div>
                      <p className="font-medium text-foreground">{item.title}</p>
                      <p className="mt-0.5 text-muted-foreground">{item.detail}</p>
                      {item.value && <p className="mt-1 text-muted-foreground">Результат проверки · {item.value}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {active.report?.groups && active.report.groups.length > 0 && (
            <div className="grid gap-2 sm:grid-cols-2">
              {active.report.groups.map((g) => (
                <div key={g.title} className="flex items-center justify-between rounded-lg border bg-background px-3 py-2 text-xs">
                  <span className="truncate font-medium">{g.title}</span>
                  <span className="ml-2 flex shrink-0 items-center gap-2 tabular-nums">
                    <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400">
                      <Check className="size-3" /> {g.pass}
                    </span>
                    {g.warn > 0 && <span className="text-amber-600 dark:text-amber-400">! {g.warn}</span>}
                    {g.fail > 0 && <span className="text-red-600 dark:text-red-400">× {g.fail}</span>}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <p className="text-xs text-muted-foreground">Нужен подробный разбор и план исправлений с оценкой сроков?</p>
            <OrderButton kind="audit-review" label="Заказать разбор с экспертом" note={`SEO-аудит #${active.id} (${active.url}, ${active.score}/100)`} />
          </div>
        </div>
      )}

      {onOpenGeo && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-5 py-3.5 text-xs">
          <span className="text-muted-foreground">
            Проверка готовности сайта к нейросетям (GEO/AEO) и замеры упоминаний вынесены в отдельный раздел.
          </span>
          <Button type="button" variant="outline" size="sm" onClick={onOpenGeo}>
            Перейти в GEO-аудит <ArrowRight className="size-3.5" />
          </Button>
        </div>
      )}
    </div>
  );
}
