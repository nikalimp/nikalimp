"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Clock, Globe, Loader2, RefreshCw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AuditReport } from "./audit-report";
import { ProjectFavicon } from "./project-favicon";
import { ProjectForm } from "./project-form";
import { audit, priorities, score, type Status } from "@/lib/audit";
import { accGet, accPost, type AccountProject, type AuditRecord } from "@/lib/account";
import { cn } from "@/lib/utils";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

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
    `# SEO-аудит сайта ${record.url}`,
    `Обновлено: ${fmtDate(record.created_at)}`,
    `Общая оценка: ${record.score} / 100${typeof record.report?.prevScore === "number" ? ` (прошлая: ${record.report.prevScore} / 100)` : ""}`,
  ];
  if (record.report?.sections?.length) {
    lines.push("", "## Разделы");
    for (const s of record.report.sections) lines.push(`- ${s.label}: ${s.score} / 100`);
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
  onProjectAdded,
  onOpenGeo,
  autoRun = false,
  onAutoRan,
}: {
  project: AccountProject | null;
  requestedSite: string;
  /** Запустить проверку сама, если у проекта ещё нет аудита (пришли с главной с адресом сайта). */
  autoRun?: boolean;
  onAutoRan?: () => void;
  onProjectAdded: (projects: AccountProject[], selectId: number) => void;
  onOpenGeo?: () => void;
}) {
  const [running, setRunning] = useState(false);
  const [loading, setLoading] = useState(Boolean(project?.id));
  const [error, setError] = useState("");
  const [active, setActive] = useState<AuditRecord | null>(null);
  const [nextAllowedAt, setNextAllowedAt] = useState<string | null>(null);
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
      const res = await accGet<{ audits: AuditRecord[]; nextAllowedAt?: string | null }>(
        "audits",
        { project_id: projectId, mode: "seo" },
      );
      const latest = res.audits[0] ?? null;
      setActive(latest);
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
  const autoStarted = useRef(false);

  useEffect(() => {
    if (!autoRun || autoStarted.current || loading || running || active || !project || cooldownActive) return;
    autoStarted.current = true;
    onAutoRan?.();
    void runAudit();
  }, [autoRun, loading, active, project?.id]); // eslint-disable-line react-hooks/exhaustive-deps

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
      if (!r.ok || !d.ok) throw new Error(d.error || "Не удалось проверить сайт");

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
          <ProjectForm suggestedUrl={requestedSite} onAdded={onProjectAdded} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {requestedSite && (
        <div className="rounded-xl border border-brand/30 bg-brand-bg/40 p-4">
          <p className="mb-3 text-sm">
            Проверим <strong className="break-all">{requestedSite}</strong>? Добавьте сайт в проекты — проверка начнётся сама.
          </p>
          <ProjectForm suggestedUrl={requestedSite} submitLabel="Добавить и проверить" onAdded={onProjectAdded} />
        </div>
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

      {running && <AuditProgress />}

      {loading && !active && (
        <div className="flex items-center justify-center rounded-xl border bg-card p-10 text-xs text-muted-foreground">
          <Loader2 className="mr-2 size-4 animate-spin" />
          Загружаем последний аудит…
        </div>
      )}

      {active && !running && <AuditReport record={active} onCopy={() => void copyReport()} copied={copied} />}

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

const STAGES = ["Открываем сайт и замеряем скорость", "Проверяем HTTPS и редиректы", "Смотрим robots.txt и карту сайта", "Читаем заголовки и мета-теги", "Ищем разметку Schema.org", "Проверяем доступ для нейросетей"];

/** Этапы проверки вместо одного спиннера: проверка идёт около 10 секунд. */
function AuditProgress() {
  const [stage, setStage] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setStage((s) => Math.min(STAGES.length - 1, s + 1)), 1700);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="rounded-xl border bg-card p-5" role="status" aria-live="polite">
      <p className="text-sm font-semibold">Проверяем сайт — это займёт около 10 секунд</p>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-brand transition-[width] duration-[1600ms] ease-linear" style={{ width: `${((stage + 1) / (STAGES.length + 1)) * 100}%` }} />
      </div>
      <ul className="mt-4 space-y-2">
        {STAGES.map((label, i) => (
          <li key={label} className={cn("flex items-center gap-2 text-xs transition-colors", i > stage ? "text-muted-foreground/50" : i === stage ? "font-medium text-foreground" : "text-muted-foreground")}>
            {i < stage ? (
              <Check className="pop-check size-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : i === stage ? (
              <Loader2 className="size-3.5 animate-spin text-brand" />
            ) : (
              <span className="size-3.5 rounded-full border" />
            )}
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}
