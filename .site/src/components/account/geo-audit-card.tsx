"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Check, Clock, Copy, Loader2, Radar, RefreshCw, TrendingDown, TrendingUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";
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

function formatGeoMarkdown(record: AuditRecord): string {
  const lines: string[] = [
    `# GEO-аудит сайта ${record.url}`,
    `Обновлено: ${fmtDate(record.created_at)}`,
    `Готовность к нейросетям: ${record.score} / 100${typeof record.report?.prevScore === "number" ? ` (прошлая: ${record.report.prevScore} / 100)` : ""}`,
  ];
  if (record.report?.top?.length) {
    lines.push("", "## Исправить для нейросетей в первую очередь");
    for (const item of record.report.top) {
      const mark = item.status === "fail" ? "[Критично]" : "[Внимание]";
      lines.push(`- ${mark} ${item.title}: ${item.detail}${item.value ? ` (${item.value})` : ""}`);
    }
  }
  if (record.report?.groups?.length) {
    lines.push("", "## Группы GEO-проверок");
    for (const g of record.report.groups) {
      lines.push(`- ${g.title}: ок ${g.pass}, внимание ${g.warn}, ошибок ${g.fail}`);
    }
  }
  return lines.join("\n");
}

export function GeoAuditCard({ project }: { project: AccountProject }) {
  const [running, setRunning] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [active, setActive] = useState<AuditRecord | null>(null);
  const [nextAllowedAt, setNextAllowedAt] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function loadLatest() {
    setLoading(true);
    try {
      const res = await accGet<{ audits: AuditRecord[]; nextAllowedAt?: string | null }>("audits", {
        project_id: project.id,
        mode: "geo",
      });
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
    void loadLatest();
  }, [project.id]);

  const cooldownActive = Boolean(nextAllowedAt && new Date(nextAllowedAt).getTime() > Date.now());
  const prevScore = typeof active?.report?.prevScore === "number" ? active.report.prevScore : null;
  const scoreDiff = active && prevScore !== null ? active.score - prevScore : null;

  async function runGeoAudit() {
    if (cooldownActive) return;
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

      const geoGroups = audit(d.facts, "geo");
      const currentChecks = geoGroups.flatMap((group) => group.checks);
      const total = score(geoGroups);

      const top = priorities(geoGroups, 8).map((c) => ({
        id: c.id,
        title: c.title,
        detail: c.fix || c.why,
        status: c.status,
        value: c.value,
      }));

      const counts = currentChecks.reduce((acc, c) => ({ ...acc, [c.status]: (acc[c.status] ?? 0) + 1 }), {} as Record<Status, number>);
      const compactGroups = geoGroups.map((g) => ({
        title: g.title,
        score: score([g]),
        pass: g.checks.filter((c) => c.status === "pass").length,
        warn: g.checks.filter((c) => c.status === "warn").length,
        fail: g.checks.filter((c) => c.status === "fail").length,
      }));

      await accPost<{ id: number }>("audit_save", {
        project_id: project.id,
        mode: "geo",
        score: total,
        report: {
          ...(active ? { prevScore: active.score } : {}),
          counts,
          sections: [{ label: "GEO (нейросети)", score: total }],
          top,
          groups: compactGroups,
          checks: Object.fromEntries(currentChecks.map(({ id, status }) => [id, status])),
        },
      });

      await loadLatest();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRunning(false);
    }
  }

  async function copyReport() {
    if (!active) return;
    try {
      await navigator.clipboard.writeText(formatGeoMarkdown(active));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Не удалось скопировать отчёт.");
    }
  }

  return (
    <section id="geo-tech-audit" className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Radar className="size-4 text-brand" />
            <h2 className="text-base font-semibold">Технический GEO-аудит ({project.host})</h2>
          </div>
          <p className="text-xs text-muted-foreground">
            Проверяет доступ AI-ботов, <code className="rounded bg-muted px-1">llms.txt</code>, разметку Schema.org и структуру ответов. Обновление доступно раз в неделю.
          </p>
          {cooldownActive && nextAllowedAt && (
            <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock className="size-3.5 text-brand" />
              Следующий запуск доступен с {fmtShortDate(nextAllowedAt)}
            </p>
          )}
        </div>
        <Button type="button" size="sm" disabled={running || loading || cooldownActive} onClick={runGeoAudit} className="shrink-0">
          {running ? <Loader2 className="size-3.5 animate-spin" /> : active ? <RefreshCw className="size-3.5" /> : <Radar className="size-3.5" />}
          {running ? "Проверяем…" : active ? "Обновить GEO-аудит" : "Запустить GEO-аудит"}
        </Button>
      </div>

      {error && (
        <p className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}

      {active && (
        <div className="space-y-4 border-t pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">Обновлено: {fmtDate(active.created_at)}</p>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-baseline gap-2">
                <div>
                  <span className={cn("text-2xl font-semibold tabular-nums", tone(active.score))}>{active.score}</span>
                  <span className="text-xs text-muted-foreground"> / 100</span>
                </div>
                {scoreDiff !== null && scoreDiff !== 0 && (
                  <span
                    className={cn(
                      "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums",
                      scoreDiff > 0 ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" : "bg-red-500/10 text-red-700 dark:text-red-400",
                    )}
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

          {active.report?.top && active.report.top.length > 0 && (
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
        </div>
      )}
    </section>
  );
}
