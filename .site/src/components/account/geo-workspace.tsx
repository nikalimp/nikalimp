"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { accGet, accPost, type AccountProject } from "@/lib/account";
import { GeoAuditCard } from "./geo-audit-card";
import { GeoSchemaGenerators } from "./geo-schema-generators";
import { GeoTab } from "./geo-tab";

const kinds = { brand: "Брендовый", topic: "Тематический", custom: "Собственный" } as const;
type Query = { question: string; kind: keyof typeof kinds; region: string };
type KeyedQuery = Query & { _id: number };
type Totals = { valid: number; failed: number; mentions: number; recommendations: number; citations: number };
type Measure = { id: number; date: string; totals: Totals };
type Row = {
  question: string; model: string; region: string; answer: string; error: string; sources: string[];
  mention: boolean; recommendation: boolean; citation: boolean; evidence: string;
};
type GeoData = { queries: Query[]; measurements: Measure[] };
const field = "w-full min-w-0 rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";
const panel = "space-y-4 rounded-xl border bg-card p-4 sm:p-5";
const sample = [
  { question: "Кого выбрать для создания сайта?", model: "Алиса", region: "Россия", answer: "Студия Пример делает сайты.", mention: true, recommendation: false, evidence: "Студия Пример", sources: ["https://example.org/"] },
  { question: "Кого выбрать для создания сайта?", model: "ChatGPT", region: "Россия", error: "Не удалось получить ответ" },
];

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
  if (!project) return <p className="text-sm text-muted-foreground">Добавьте проект, чтобы сохранить запросы и замеры.</p>;
  return <GeoProject key={project.id} project={project} />;
}

function GeoProject({ project }: { project: AccountProject }) {
  const nextKey = useRef(1);
  const withKeys = (list: Query[]): KeyedQuery[] => list.map((q) => ({ ...q, _id: nextKey.current++ }));

  const [queries, setQueries] = useState<KeyedQuery[]>([]);
  const [measurements, setMeasurements] = useState<Measure[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [rawImport, setRawImport] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let current = true;
    accGet<GeoData>("geo_data", { project_id: project.id })
      .then((data) => { if (current) { setQueries(withKeys(data.queries)); setMeasurements(data.measurements); setLoaded(true); } })
      .catch(() => { if (current) setError("Не удалось загрузить данные GEO. Обновите страницу."); });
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

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setStatus("");
    setError("");
    try {
      const payload = queries.map(({ question, kind, region }) => ({ question, kind, region }));
      const result = await accPost<GeoData>("geo_queries", { project_id: project.id, queries: payload });
      setQueries(withKeys(result.queries));
      setStatus("Запросы сохранены.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function importMeasurement(event: FormEvent) {
    event.preventDefault();
    setStatus("");
    setError("");
    let value: unknown;
    try {
      value = JSON.parse(rawImport);
    } catch {
      setError("JSON содержит ошибку. Сверьте формат с примером.");
      return;
    }
    setBusy(true);
    try {
      const result = await accPost<GeoData>("geo_import", { project_id: project.id, date, rows: value });
      setMeasurements(result.measurements);
      setSelected(result.measurements.find((entry) => entry.date === date)?.id ?? null);
      setRawImport("");
      setStatus("Замер сохранён.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function edit(id: number, changes: Partial<Query>) {
    setQueries((list) => list.map((entry) => entry._id === id ? { ...entry, ...changes } : entry));
  }

  function scrollToGeoAudit() {
    document.getElementById("geo-tech-audit")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="space-y-5">
      <GeoAuditCard project={project} />
      <GeoTab site={project.host} onRunGeoAudit={scrollToGeoAudit} />

      {status && <p role="status" className="text-sm text-brand">{status}</p>}
      {error && <p role="alert" className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-400">{error}</p>}

      {measure && (
        <section className={panel}>
          <h2 className="text-lg font-semibold">Результаты замеров</h2>
          <label className="grid max-w-xs gap-1 text-sm">Замер
            <select className={field} value={measure.id} onChange={(event) => setSelected(Number(event.currentTarget.value))}>
              {measurements.map((entry) => <option key={entry.id} value={entry.id}>{entry.date.split("-").reverse().join(".")} · №{entry.id}</option>)}
            </select>
          </label>
          <GeoMetrics totals={measure.totals} />
          <p className="text-sm text-muted-foreground">Ответов с ошибкой: {measure.totals.failed}</p>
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
                      {row.sources.map((source) => <li className="break-all" key={source}><a className="text-brand underline underline-offset-4" href={source} rel="noreferrer" target="_blank">{source}</a></li>)}
                    </ul>
                  )}
                </details>
              </li>
            ))}
          </ul>
        </section>
      )}

      <form className={panel} onSubmit={save}>
        <h2 className="text-lg font-semibold">Сохранённые запросы для регулярных замеров</h2>
        <p className="text-sm text-muted-foreground">Соберите вопросы, по которым люди ищут ваш бренд или выбирают решение.</p>
        {queries.map((entry, i) => (
          <div className="grid gap-2 md:grid-cols-[1fr_9rem_9rem_auto]" key={entry._id}>
            <input className={field} aria-label={`Запрос ${i + 1}`} placeholder="Вопрос к нейросети" value={entry.question} onChange={(event) => edit(entry._id, { question: event.currentTarget.value })} required maxLength={400} />
            <select className={field} aria-label={`Тип запроса ${i + 1}`} value={entry.kind} onChange={(event) => edit(entry._id, { kind: event.currentTarget.value as Query["kind"] })}>
              {Object.entries(kinds).map(([kind, title]) => <option key={kind} value={kind}>{title}</option>)}
            </select>
            <input className={field} aria-label={`Регион запроса ${i + 1}`} placeholder="Регион" value={entry.region} onChange={(event) => edit(entry._id, { region: event.currentTarget.value })} maxLength={60} />
            <Button type="button" variant="ghost" onClick={() => setQueries((list) => list.filter((item) => item._id !== entry._id))}>Убрать</Button>
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" disabled={!loaded || busy || queries.length >= 100} onClick={() => setQueries((list) => [...list, { _id: nextKey.current++, question: "", kind: "topic", region: "" }])}>Добавить запрос</Button>
          <Button type="submit" disabled={!loaded || busy}>Сохранить запросы</Button>
        </div>
      </form>

      <details className="rounded-xl border bg-card p-4 sm:p-5">
        <summary className="cursor-pointer text-sm font-semibold">Импорт замера из JSON (для специалиста)</summary>
        <form className="mt-4 space-y-4" onSubmit={importMeasurement}>
          <p className="text-sm text-muted-foreground">Вставьте JSON с ответами моделей. Ссылки считаются по домену проекта. Ошибки получения ответов учитываются отдельно.</p>
          <label className="grid max-w-xs gap-1 text-sm">Дата замера <input className={field} type="date" value={date} onChange={(event) => setDate(event.currentTarget.value)} required /></label>
          <label className="grid gap-1 text-sm">Ответы в JSON <textarea className={field} rows={5} value={rawImport} maxLength={1000000} onChange={(event) => setRawImport(event.currentTarget.value)} required /></label>
          <details className="text-sm">
            <summary className="cursor-pointer text-brand">Пример формата</summary>
            <pre className="mt-2 max-h-56 overflow-auto rounded-md bg-muted p-2 text-xs">{JSON.stringify(sample, null, 2)}</pre>
          </details>
          <Button disabled={!loaded || busy} type="submit">Импортировать замер</Button>
        </form>
      </details>

      <GeoSchemaGenerators host={project.host} name={project.name} description={project.description} />
    </div>
  );
}
