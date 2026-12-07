"use client";

import { useEffect, useState } from "react";
import { accGet, type AccountProject } from "@/lib/account";
import { GeoAuditCard } from "./geo-audit-card";
import { OrderButton } from "./order-banner";

type Totals = { valid: number; failed: number; mentions: number; recommendations: number; citations: number };
type Measure = { id: number; date: string; totals: Totals };
type Row = {
  question: string; model: string; region: string; answer: string; error: string; sources: string[];
  mention: boolean; recommendation: boolean; citation: boolean; evidence: string;
};
type GeoData = { measurements: Measure[] };

const field = "w-full min-w-0 rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";
const panel = "space-y-4 rounded-xl border bg-card p-4 sm:p-5";

function GeoMetrics({ totals }: { totals: Totals }) {
  const percent = (count: number) => totals.valid ? `${(count / totals.valid * 100).toLocaleString("ru-RU", { maximumFractionDigits: 1 })}%` : "—";
  return (
    <dl className="grid gap-2 text-sm sm:grid-cols-3">
      {([["Упоминания", totals.mentions], ["Рекомендации", totals.recommendations], ["Ссылки на сайт", totals.citations]] as const).map(([label, count]) => (
        <div key={label} className="rounded-lg border bg-background p-3">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="font-semibold tabular-nums">{percent(count)} <span className="font-normal text-muted-foreground">· {count} из {totals.valid}</span></dd>
        </div>
      ))}
    </dl>
  );
}

export function GeoWorkspace({ project }: { project: AccountProject | null }) {
  if (!project) return <p className="text-sm text-muted-foreground">Добавьте проект, чтобы запустить GEO-аудит и смотреть результаты замеров.</p>;
  return <GeoProject key={project.id} project={project} />;
}

function GeoProject({ project }: { project: AccountProject }) {
  const [measurements, setMeasurements] = useState<Measure[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let current = true;
    accGet<GeoData>("geo_data", { project_id: project.id })
      .then((data) => {
        if (current) {
          setMeasurements(data.measurements ?? []);
          setLoaded(true);
        }
      })
      .catch(() => {
        if (current) {
          setError("Не удалось загрузить результаты замеров GEO.");
          setLoaded(true);
        }
      });
    return () => { current = false; };
  }, [project.id]);

  const measure = measurements.find((entry) => entry.id === selected) ?? measurements[0];
  const measureId = measure?.id;

  useEffect(() => {
    if (!measureId) return;
    let current = true;
    setRows([]);
    accGet<{ rows: Row[] }>("geo_measurement", { project_id: project.id, id: measureId })
      .then((data) => { if (current) setRows(data.rows); })
      .catch(() => { if (current) setError("Не удалось открыть ответы выбранного замера."); });
    return () => { current = false; };
  }, [project.id, measureId]);

  return (
    <div className="space-y-5">
      <GeoAuditCard project={project} />

      {error && (
        <p role="alert" className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-400">
          {error}
        </p>
      )}

      {measure ? (
        <section className={panel}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold">Результаты замеров в нейросетях</h2>
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              Замер
              <select className={field} value={measure.id} onChange={(event) => setSelected(Number(event.currentTarget.value))}>
                {measurements.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.date.split("-").reverse().join(".")} · №{entry.id}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <GeoMetrics totals={measure.totals} />
          {measure.totals.failed > 0 && (
            <p className="text-xs text-muted-foreground">Ответов с ошибкой: {measure.totals.failed}</p>
          )}
          <ul className="divide-y rounded-md border px-3">
            {rows.map((row, i) => (
              <li className="py-2" key={`${row.model}-${row.question}-${i}`}>
                <details className="text-sm">
                  <summary className="cursor-pointer font-medium">{row.model} · {row.question}</summary>
                  {row.region && <p className="mt-1 text-xs text-muted-foreground">{row.region}</p>}
                  <p className="mt-2 whitespace-pre-wrap break-words">{row.error || row.answer}</p>
                  {!row.error && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      Упоминание: {row.mention ? "да" : "нет"} · рекомендация: {row.recommendation ? "да" : "нет"} · ссылка на сайт: {row.citation ? "да" : "нет"}
                    </p>
                  )}
                  {row.evidence && <blockquote className="mt-2 border-l-2 pl-2">{row.evidence}</blockquote>}
                  {row.sources.length > 0 && (
                    <ul className="mt-2 space-y-1">
                      {row.sources.map((source) => (
                        <li className="break-all" key={source}>
                          <a className="text-brand underline underline-offset-4" href={source} rel="noreferrer" target="_blank">
                            {source}
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </details>
              </li>
            ))}
          </ul>
        </section>
      ) : loaded ? (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-5">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold">Результаты замеров в нейросетях</h2>
            <p className="text-xs text-muted-foreground">
              Замеры видимости {project.host} в Алисе, ChatGPT, Perplexity и DeepSeek появятся здесь после проведения проверки.
            </p>
          </div>
          <OrderButton kind="geo" label="Заказать GEO-замер" />
        </section>
      ) : null}
    </div>
  );
}
