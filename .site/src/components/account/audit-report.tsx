"use client";

import { useEffect, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { AlertTriangle, Check, Copy, FileDown, Sparkles, TrendingDown, TrendingUp, Wrench, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OrderButton } from "./order-banner";
import type { AuditRecord } from "@/lib/account";
import { cn } from "@/lib/utils";

const R = 52;
const LEN = 2 * Math.PI * R;

const tone = (n: number) =>
  n >= 80 ? "text-emerald-600 dark:text-emerald-400" : n >= 50 ? "text-amber-600 dark:text-amber-400" : "text-red-600 dark:text-red-400";
const stroke = (n: number) => (n >= 80 ? "#10b981" : n >= 50 ? "#f59e0b" : "#ef4444");
const barBg = (n: number) => (n >= 80 ? "bg-emerald-500" : n >= 50 ? "bg-amber-500" : "bg-red-500");

function verdict(score: number) {
  if (score >= 80) return "Сайт в хорошей форме. Осталось убрать мелочи.";
  if (score >= 50) return "Есть ошибки, которые мешают поиску и нейросетям находить сайт.";
  return "Серьёзные ошибки: поисковики и нейросети плохо видят сайт.";
}

function fmtDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString("ru-RU", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
  } catch {
    return iso.slice(0, 10);
  }
}

/** Плавный счётчик от 0 до target. */
function useCountUp(target: number, run: boolean, ms = 1400) {
  const [value, setValue] = useState(run ? 0 : target);
  useEffect(() => {
    if (!run) {
      setValue(target);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      setValue(Math.round(target * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, run, ms]);
  return value;
}

/** Отчёт анимируется один раз за сессию для каждого аудита. */
function useFirstView(id: number) {
  const [first, setFirst] = useState(false);
  useEffect(() => {
    const key = `nk_audit_seen_${id}`;
    try {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      if (!sessionStorage.getItem(key)) {
        setFirst(true);
        sessionStorage.setItem(key, "1");
      }
    } catch {
      setFirst(true);
    }
  }, [id]);
  return first;
}

export function AuditReport({ record, onCopy, copied }: { record: AuditRecord; onCopy: () => void; copied: boolean }) {
  const animate = useFirstView(record.id);
  const [drawn, setDrawn] = useState(!animate);
  const [printing, setPrinting] = useState(false);
  const shown = useCountUp(record.score, animate);

  useEffect(() => {
    if (!animate) {
      setDrawn(true);
      return;
    }
    setDrawn(false);
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setDrawn(true)));
    return () => cancelAnimationFrame(raf);
  }, [animate]);

  const report = record.report;
  const prev = typeof report?.prevScore === "number" ? report.prevScore : null;
  const diff = prev !== null ? record.score - prev : null;
  const top = report?.top ?? [];
  const fails = top.filter((t) => t.status === "fail").length;
  const delay = (i: number) => (animate ? { animationDelay: `${1300 + i * 140}ms` } : undefined);
  const host = record.url.replace(/^https?:\/\//, "").replace(/\/$/, "");

  function savePdf() {
    const cls = "print-doc-only";
    const title = document.title;
    let cleaned = false;
    const done = () => {
      if (cleaned) return;
      cleaned = true;
      document.body.classList.remove(cls);
      document.title = title;
      setPrinting(false);
      window.removeEventListener("afterprint", done);
    };
    flushSync(() => setPrinting(true));
    // Имя файла PDF берётся из заголовка страницы
    document.title = `Аудит ${host} — ${record.score} из 100`;
    window.addEventListener("afterprint", done);
    requestAnimationFrame(() => {
      document.body.classList.add(cls);
      window.print();
      setTimeout(done, 1000);
    });
  }

  return (
    <div className="space-y-5 rounded-xl border bg-card p-5 sm:p-6">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="relative size-32 shrink-0 self-center">
          <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden="true">
            <circle cx="60" cy="60" r={R} fill="none" stroke="currentColor" strokeWidth="12" className="text-muted" />
            <circle
              cx="60"
              cy="60"
              r={R}
              fill="none"
              stroke={stroke(record.score)}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={LEN}
              strokeDashoffset={drawn ? LEN * (1 - record.score / 100) : LEN}
              className="report-arc"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center" role="img" aria-label={`Оценка ${record.score} из 100`}>
            <span className={cn("text-4xl font-semibold tabular-nums", tone(record.score))}>{shown}</span>
            <span className="text-[11px] text-muted-foreground">из 100</span>
          </div>
        </div>
        <div className="min-w-0 flex-1 space-y-1.5 text-center sm:text-left">
          <p className="break-all text-lg font-semibold">{host}</p>
          <p className="text-sm text-foreground">{verdict(record.score)}</p>
          <p className="text-xs text-muted-foreground">Проверено {fmtDate(record.created_at)}</p>
          {diff !== null && diff !== 0 && (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums",
                diff > 0 ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" : "bg-red-500/10 text-red-700 dark:text-red-400",
              )}
            >
              {diff > 0 ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
              {diff > 0 ? `+${diff}` : diff} к прошлой проверке
            </span>
          )}
        </div>
      </div>

      {report?.l0Blocked && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/5 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
          <strong>Обнаружен блокер доступа (L0):</strong> страница закрыта от индексации или не пускает ботов, поэтому итог ограничен до {record.score}/100.
          {typeof report.scoreIfIndexable === "number" && (
            <> Потенциал сайта без блокера: <strong>{report.scoreIfIndexable}/100</strong>.</>
          )}
        </div>
      )}

      {report?.sections && report.sections.length > 0 && (
        <div className={cn("grid gap-3", report.sections.length >= 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
          {report.sections.map((s) => (
            <div key={s.label} className="rounded-lg border bg-background px-3.5 py-3">
              <div className="flex items-baseline justify-between text-xs">
                <span className="text-muted-foreground">{s.label}</span>
                <span className={cn("font-semibold tabular-nums", tone(s.score))}>{s.score} / 100</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                <div className={cn("report-bar h-full rounded-full", barBg(s.score))} style={{ width: drawn ? `${s.score}%` : "0%" }} />
              </div>
            </div>
          ))}
        </div>
      )}

      {top.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-sm font-semibold">Исправьте в первую очередь</h3>
          {fails > 0 && (
            <p className="report-row flex items-center gap-2 rounded-lg bg-brand-bg/60 px-3 py-2 text-xs text-foreground" style={delay(0)}>
              <Sparkles className="size-3.5 shrink-0 text-brand" />
              Быстрее всего балл вырастет, если исправить {fails === 1 ? "1 критичную ошибку" : `${fails} критичных ошибки`} сверху списка.
            </p>
          )}
          <ul className="space-y-2">
            {top.map((item, idx) => (
              <li key={item.id ?? idx} className="report-row flex items-start gap-2.5 rounded-lg border bg-background p-3 text-xs" style={delay(idx + 1)}>
                {item.status === "fail" ? (
                  <X className="mt-0.5 size-4 shrink-0 text-red-600 dark:text-red-400" />
                ) : (
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                )}
                <div>
                  <p className="font-medium text-foreground">{item.title}</p>
                  <p className="mt-0.5 text-muted-foreground">{item.detail}</p>
                  {item.value && <p className="mt-1 text-muted-foreground">Сейчас: {item.value}</p>}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {report?.groups && report.groups.length > 0 && (
        <details className="group rounded-lg border bg-background">
          <summary className="cursor-pointer px-3 py-2.5 text-xs font-medium">Все группы проверок</summary>
          <div className="grid gap-2 border-t p-3 sm:grid-cols-2">
            {report.groups.map((g) => (
              <div key={g.title} className="flex items-center justify-between rounded-md bg-muted/40 px-3 py-2 text-xs">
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
        </details>
      )}

      <p className="rounded-lg bg-muted/50 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
        Автоматика проверила уровни <strong className="text-foreground">L0–L3</strong> (доступ ботов, HTML без JS, структуру и форму ответа). Уровни{" "}
        <strong className="text-foreground">L4–L5</strong> (авторитетность, внешние упоминания и цитирование в ответах нейросетей) оцениваются в полном GEO-аудите.
      </p>

      <div className="flex flex-col gap-3 rounded-xl border border-brand/30 bg-brand-bg/50 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-0.5">
          <p className="flex items-center gap-1.5 text-sm font-semibold">
            <Wrench className="size-4 text-brand" /> Исправим ошибки за вас
          </p>
          <p className="text-xs text-muted-foreground">Отправим заявку, а мы напишем в Telegram со сроком и ценой.</p>
        </div>
        <OrderButton
          kind="audit-fix"
          label="Заказать исправление"
          size="default"
          celebrate
          note={`SEO-аудит #${record.id} (${host}, ${record.score}/100)`}
          className="shrink-0"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={savePdf}>
          <FileDown className="size-3.5" /> Скачать PDF
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onCopy}>
          {copied ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
          {copied ? "Скопировано" : "Копировать текстом"}
        </Button>
      </div>

      {printing && createPortal(<PrintReport record={record} host={host} />, document.body)}
    </div>
  );
}

/** Копия отчёта для PDF: чёрный текст на белом, без анимаций. */
function PrintReport({ record, host }: { record: AuditRecord; host: string }) {
  const r = record.report;
  const mark = (s: string) => (s === "fail" ? "Критично" : "Внимание");
  return (
    <div className="print-doc print-audit">
      <p style={{ fontSize: "9pt", color: "#555" }}>nikalimp.ru · SEO-аудит</p>
      <h1>Аудит сайта {host}</h1>
      <p>
        Оценка: <strong>{record.score} из 100</strong>
        {typeof r?.prevScore === "number" ? ` (прошлая проверка: ${r.prevScore})` : ""}. Проверено {fmtDate(record.created_at)}.
      </p>
      <p>{verdict(record.score)}</p>
      {r?.sections && r.sections.length > 0 && (
        <>
          <h2>Разделы</h2>
          <table>
            <tbody>
              {r.sections.map((s) => (
                <tr key={s.label}>
                  <td>{s.label}</td>
                  <td>{s.score} / 100</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {r?.top && r.top.length > 0 && (
        <>
          <h2>Исправить в первую очередь</h2>
          <ol>
            {r.top.map((t, i) => (
              <li key={t.id ?? i} style={{ marginBottom: "6pt" }}>
                <strong>
                  {mark(t.status)}: {t.title}
                </strong>
                <br />
                {t.detail}
                {t.value ? ` Сейчас: ${t.value}.` : ""}
              </li>
            ))}
          </ol>
        </>
      )}
      {r?.groups && r.groups.length > 0 && (
        <>
          <h2>Группы проверок</h2>
          <table>
            <thead>
              <tr>
                <th>Группа</th>
                <th>Норма</th>
                <th>Внимание</th>
                <th>Ошибки</th>
              </tr>
            </thead>
            <tbody>
              {r.groups.map((g) => (
                <tr key={g.title}>
                  <td>{g.title}</td>
                  <td>{g.pass}</td>
                  <td>{g.warn}</td>
                  <td>{g.fail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <h2>Что дальше</h2>
      <p>Исправить ошибки можно самостоятельно по списку выше или заказать исправление в личном кабинете: nikalimp.ru/cabinet/</p>
    </div>
  );
}
