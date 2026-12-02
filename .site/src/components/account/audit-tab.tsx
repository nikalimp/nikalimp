"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Check, Globe, History, Loader2, Plus, RefreshCw, Search, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OrderButton } from "./order-banner";
import { audit, priorities, score, type Status } from "@/lib/audit";
import { accGet, accPost, type AccountProject, type AuditRecord } from "@/lib/account";
import { cn } from "@/lib/utils";

const tone = (n: number) =>
  n >= 80 ? "text-emerald-600 dark:text-emerald-400" : n >= 50 ? "text-amber-600 dark:text-amber-400" : "text-red-600 dark:text-red-400";

function fmtDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString("ru-RU", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  } catch {
    return iso.slice(0, 10);
  }
}

export function AuditTab({
  project,
  onProjectAdded,
}: {
  project: AccountProject | null;
  onProjectAdded: (projects: AccountProject[], selectId: number) => void;
}) {
  const [newUrl, setNewUrl] = useState("");
  const [adding, setAdding] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [audits, setAudits] = useState<AuditRecord[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [summaryEnabled, setSummaryEnabled] = useState(false);
  const [summaryBusy, setSummaryBusy] = useState(false);

  async function loadHistory(projectId?: number) {
    try {
      const res = await accGet<{ audits: AuditRecord[]; summaryEnabled: boolean }>(
        "audits",
        projectId ? { project_id: projectId } : undefined,
      );
      setAudits(res.audits);
      setSummaryEnabled(res.summaryEnabled);
      setSelectedId(res.audits[0]?.id ?? null);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadHistory(project?.id);
  }, [project?.id]);

  const active = audits.find((a) => a.id === selectedId) ?? audits[0] ?? null;

  async function addFirstProject(e: React.FormEvent) {
    e.preventDefault();
    if (!newUrl.trim()) return;
    setAdding(true);
    setError("");
    try {
      const res = await accPost<{ ok: boolean; id: number; projects: AccountProject[] }>("project_add", { url: newUrl.trim() });
      setNewUrl("");
      onProjectAdded(res.projects, res.id);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setAdding(false);
    }
  }

  async function runAudit() {
    if (!project) return;
    setRunning(true);
    setError("");
    try {
      const r = await fetch("/api/audit.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: project.url }),
      });
      const d = await r.json().catch(() => ({ error: "Сервер проверки не ответил" }));
      if (!r.ok || !d.ok) throw new Error(d.error || "Не удалось проверить сайт");

      const siteGroups = audit(d.facts, "site");
      const seoGroups = audit(d.facts, "seo");
      const geoGroups = audit(d.facts, "geo");
      const allGroups = [...siteGroups, ...seoGroups, ...geoGroups];

      const sections = [
        { label: "Техника", score: score(siteGroups) },
        { label: "SEO", score: score(seoGroups) },
        { label: "GEO (нейросети)", score: score(geoGroups) },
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
        .map((c) => ({ title: c.title, detail: c.fix || c.why, status: c.status }));

      const counts = allGroups
        .flatMap((g) => g.checks)
        .reduce((acc, c) => ({ ...acc, [c.status]: (acc[c.status] ?? 0) + 1 }), {} as Record<Status, number>);

      const compactGroups = allGroups.map((g) => {
        const pass = g.checks.filter((c) => c.status === "pass").length;
        const warn = g.checks.filter((c) => c.status === "warn").length;
        const fail = g.checks.filter((c) => c.status === "fail").length;
        return { title: g.title, score: score([g]), pass, warn, fail };
      });

      const saved = await accPost<{ id: number }>("audit_save", {
        project_id: project.id,
        mode: "full",
        score: total,
        report: { counts, sections, top, groups: compactGroups },
      });

      await loadHistory(project.id);
      setSelectedId(saved.id);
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
      setAudits((prev) => prev.map((a) => (a.id === id ? { ...a, summary: res.summary } : a)));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSummaryBusy(false);
    }
  }

  if (!project) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border bg-card p-6 text-center">
        <span className="mx-auto mb-3 flex size-10 items-center justify-center rounded-lg border bg-background text-muted-foreground">
          <Globe className="size-5" />
        </span>
        <h2 className="text-base font-semibold">Добавьте сайт в проекты</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Аудит запускается по добавленному проекту. Бесплатно можно добавить до 2 сайтов — потом их можно переключать в меню слева.
        </p>
        <form onSubmit={addFirstProject} className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            placeholder="example.ru"
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
            className="h-10 flex-1 rounded-md border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
          />
          <Button type="submit" disabled={adding} className="h-10">
            {adding ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
            Добавить проект
          </Button>
        </form>
        {error && (
          <p className="mt-3 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400" role="alert">
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 rounded-xl border bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <img
              src={`https://favicon.yandex.net/favicon/${project.host}`}
              alt=""
              width={18}
              height={18}
              className="size-4.5 rounded-xs"
            />
            <h2 className="text-base font-semibold">{project.host}</h2>
          </div>
          <p className="text-xs text-muted-foreground">
            Единый аудит (Техника + SEO + GEO) за 10 секунд. Все замеры сохраняются в историю проекта.
          </p>
        </div>
        <Button type="button" disabled={running} onClick={runAudit} className="h-10 shrink-0">
          {running ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
          {running ? "Проверяем…" : "Запустить аудит"}
        </Button>
      </div>

      {error && (
        <p className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}

      {active && (
        <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
          <div className="space-y-4 rounded-xl border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
              <div>
                <p className="text-sm font-semibold">{active.url}</p>
                <p className="mt-1 text-xs text-muted-foreground">Проверено: {fmtDate(active.created_at)}</p>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <span className={cn("text-3xl font-semibold tabular-nums", tone(active.score))}>{active.score}</span>
                  <span className="text-xs text-muted-foreground"> / 100</span>
                </div>
                <Button type="button" variant="outline" size="sm" disabled={running} onClick={runAudit}>
                  <RefreshCw className="size-3.5" />
                  Повторить
                </Button>
              </div>
            </div>

            {active.report?.sections && active.report.sections.length > 0 && (
              <div className="grid gap-2.5 sm:grid-cols-3">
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
                <span className="text-xs text-muted-foreground">Получите короткое резюме и 3 приоритетных шага под вашу цель.</span>
                <Button type="button" size="sm" variant="outline" disabled={summaryBusy} onClick={() => requestSummary(active.id)}>
                  {summaryBusy ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
                  Краткий вывод ИИ
                </Button>
              </div>
            ) : null}

            {active.report?.top && active.report.top.length > 0 && (
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Исправьте в первую очередь
                </h3>
                <ul className="space-y-2">
                  {active.report.top.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 rounded-lg border bg-background p-3 text-xs">
                      {item.status === "fail" ? (
                        <X className="mt-0.5 size-4 shrink-0 text-red-600 dark:text-red-400" />
                      ) : (
                        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                      )}
                      <div>
                        <p className="font-medium text-foreground">{item.title}</p>
                        <p className="mt-0.5 text-muted-foreground">{item.detail}</p>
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
              <p className="text-xs text-muted-foreground">Нужен подробный разбор и план исправлений с оценкой сроков?</p>
              <OrderButton kind="audit-review" label="Заказать разбор с экспертом" note={`Аудит #${active.id} (${active.url}, ${active.score}/100)`} />
            </div>
          </div>

          <div className="rounded-xl border bg-card p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-medium">
              <History className="size-4 text-muted-foreground" />
              История проверок ({audits.length})
            </div>
            <ul className="space-y-1.5">
              {audits.map((a) => (
                <li key={a.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(a.id)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors",
                      a.id === active.id ? "border-brand bg-brand-bg/40" : "border-transparent hover:bg-muted/60",
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">{a.url}</p>
                      <p className="text-[11px] text-muted-foreground">{fmtDate(a.created_at)}</p>
                    </div>
                    <span className={cn("shrink-0 font-mono text-sm font-semibold tabular-nums", tone(a.score))}>
                      {a.score}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
