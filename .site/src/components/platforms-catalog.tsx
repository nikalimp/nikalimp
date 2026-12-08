"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Globe, Layers, Search, Sparkles } from "lucide-react";

export type PlatformCardItem = {
  slug: string;
  name: string;
  title: string;
  short: string;
  category: string;
  formats: string[];
  regions: string[];
  seoValue: string;
  geoValue: string;
  autopost: string;
};

type Props = {
  items: PlatformCardItem[];
  categories: readonly string[];
  formats: readonly string[];
  regions: readonly string[];
};

const norm = (s: string) => s.replace(/\u00a0/g, " ").trim().toLowerCase();

export function PlatformsCatalog({ items, categories, formats, regions }: Props) {
  const [format, setFormat] = useState("Все");
  const [region, setRegion] = useState("Все");
  const [category, setCategory] = useState("Все");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((p) => {
      if (category !== "Все" && norm(p.category) !== norm(category)) return false;
      if (format !== "Все" && !p.formats.some((f) => norm(f) === norm(format))) return false;
      if (region !== "Все" && !p.regions.some((r) => norm(r) === norm(region))) return false;
      if (!q) return true;
      const hay = [p.name, p.title, p.short, p.category, ...p.formats, ...p.regions, p.seoValue, p.geoValue, p.autopost]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [items, category, format, region, query]);

  const grouped = useMemo(() => {
    const order = category === "Все" ? categories : [category];
    return order
      .map((name) => ({ name, items: filtered.filter((p) => norm(p.category) === norm(name)) }))
      .filter((g) => g.items.length > 0);
  }, [filtered, category, categories]);

  const hasFilters = format !== "Все" || region !== "Все" || category !== "Все" || query.trim() !== "";

  return (
    <div className="mt-8">
      <div className="mx-auto max-w-4xl space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <label htmlFor="platforms-search" className="sr-only">Поиск по площадкам и соцсетям</label>
          <input
            id="platforms-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск: Дзен, Хабр, Zenodo, вертикальное видео, автопостинг…"
            className="h-11 w-full rounded-xl border bg-background pl-10 pr-4 text-sm outline-none focus:border-ring focus:ring-[3px] focus:ring-ring/30"
          />
        </div>

        <div className="space-y-2">
          <p className="text-center font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Формат контента</p>
          <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label="Фильтр по формату контента">
            {["Все", ...formats].map((f) => {
              const active = format === f;
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFormat(f)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "border-brand bg-brand-bg text-brand"
                      : "bg-card text-muted-foreground hover:border-brand/40 hover:text-foreground"
                  }`}
                >
                  {f === "Все" ? "Все форматы" : f}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-center font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Доступность и страны</p>
          <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label="Фильтр по странам">
            {["Все", ...regions].map((r) => {
              const active = region === r;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRegion(r)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "border-foreground bg-foreground text-background"
                      : "bg-background text-muted-foreground hover:border-foreground/40 hover:text-foreground"
                  }`}
                >
                  {r === "Все" ? "Все страны" : r}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label="Фильтр по категории">
          {["Все", ...categories].map((c) => {
            const active = category === c;
            return (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "border-brand/60 bg-brand-bg/70 text-brand"
                    : "bg-background text-muted-foreground hover:border-brand/40 hover:text-foreground"
                }`}
              >
                {c === "Все" ? "Все типы площадок" : c}
              </button>
            );
          })}
        </div>
      </div>

      {hasFilters && (
        <div className="mt-6 flex items-center justify-between text-sm text-muted-foreground">
          <p>Найдено площадок: <span className="font-mono font-medium text-foreground">{filtered.length}</span></p>
          <button
            type="button"
            onClick={() => {
              setFormat("Все");
              setRegion("Все");
              setCategory("Все");
              setQuery("");
            }}
            className="text-brand hover:underline"
          >
            Сбросить фильтры
          </button>
        </div>
      )}

      {grouped.length === 0 ? (
        <div className="mt-10 rounded-xl border bg-card p-8 text-center">
          <p className="font-medium">По выбранным тегам площадок нет.</p>
          <p className="mt-1 text-sm text-muted-foreground">Снимите часть фильтров по формату или региону.</p>
        </div>
      ) : (
        <div className="mt-10 space-y-12">
          {grouped.map((g) => (
            <section key={g.name}>
              <div className="flex items-baseline justify-between border-b pb-3">
                <h2 className="text-2xl font-semibold tracking-tight">{g.name}</h2>
                <span className="font-mono text-xs text-muted-foreground">{g.items.length}</span>
              </div>
              <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {g.items.map((p) => (
                  <li key={p.slug}>
                    <Link
                      href={`/platforms/${p.slug}/`}
                      className="card group flex h-full flex-col rounded-xl border bg-card p-5 transition-colors hover:border-brand/40"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1 font-medium text-brand">
                          <Globe className="size-3.5 shrink-0" aria-hidden="true" />
                          {p.regions.slice(0, 2).join(" · ")}
                        </span>
                        <span className="truncate font-mono text-[11px]">{p.seoValue}</span>
                      </div>
                      <p className="mt-3 font-semibold leading-snug group-hover:text-brand">{p.name}</p>
                      <p className="mt-2 flex-1 text-sm text-muted-foreground">{p.short}</p>
                      <p className="mt-3 flex items-start gap-1.5 text-xs text-muted-foreground">
                        <Sparkles className="mt-0.5 size-3.5 shrink-0 text-brand" aria-hidden="true" />
                        <span>GEO: {p.geoValue}</span>
                      </p>
                      {p.formats.length > 0 && (
                        <p className="mt-3 flex flex-wrap gap-1.5">
                          {p.formats.slice(0, 4).map((f) => (
                            <span key={f} className="inline-flex items-center gap-1 rounded-full border bg-background px-2 py-0.5 text-[11px] text-muted-foreground">
                              <Layers className="size-2.5" aria-hidden="true" />
                              {f}
                            </span>
                          ))}
                        </p>
                      )}
                      <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand">
                        Разбор площадки
                        <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
