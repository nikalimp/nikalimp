"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, MapPin, Search, Users } from "lucide-react";

export type ClubCardItem = {
  slug: string;
  name: string;
  title: string;
  short: string;
  country: string;
  cities: string[];
  segment: string;
  threshold: string;
  price: string;
  formats: string[];
};

type Props = {
  items: ClubCardItem[];
  countries: readonly string[];
  segments: readonly string[];
};

export function BusinessClubsCatalog({ items, countries, segments }: Props) {
  const [country, setCountry] = useState<string>("Все");
  const [segment, setSegment] = useState<string>("Все");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((c) => {
      if (country !== "Все" && c.country !== country) return false;
      if (segment !== "Все" && c.segment !== segment) return false;
      if (!q) return true;
      const hay = [c.name, c.title, c.short, c.country, ...c.cities, c.threshold, c.price, ...c.formats]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [items, country, segment, query]);

  const grouped = useMemo(() => {
    const order = segment === "Все" ? segments : [segment];
    return order
      .map((name) => ({ name, items: filtered.filter((c) => c.segment === name) }))
      .filter((g) => g.items.length > 0);
  }, [filtered, segment, segments]);

  const hasFilters = country !== "Все" || segment !== "Все" || query.trim() !== "";

  return (
    <div className="mt-8">
      <div className="mx-auto max-w-4xl space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <label htmlFor="clubs-search" className="sr-only">Поиск по бизнес-клубам</label>
          <input
            id="clubs-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск по названию, городу, формату или порогу входа…"
            className="h-11 w-full rounded-xl border bg-background pl-10 pr-4 text-sm outline-none focus:border-ring focus:ring-[3px] focus:ring-ring/30"
          />
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label="Фильтр по стране">
          {["Все", ...countries].map((c) => {
            const active = country === c;
            const cnt = c === "Все" ? items.length : items.filter((x) => x.country === c).length;
            return (
              <button
                key={c}
                type="button"
                onClick={() => setCountry(c)}
                className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "border-brand bg-brand-bg text-brand"
                    : "bg-card text-muted-foreground hover:border-brand/40 hover:text-foreground"
                }`}
              >
                {c} <span className="ml-1 font-mono text-xs opacity-75">{cnt}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label="Фильтр по сегменту">
          {["Все", ...segments].map((s) => {
            const active = segment === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => setSegment(s)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "border-foreground bg-foreground text-background"
                    : "bg-background text-muted-foreground hover:border-foreground/40 hover:text-foreground"
                }`}
              >
                {s === "Все" ? "Все сегменты" : s}
              </button>
            );
          })}
        </div>
      </div>

      {hasFilters && (
        <div className="mt-6 flex items-center justify-between text-sm text-muted-foreground">
          <p>Найдено клубов: <span className="font-mono font-medium text-foreground">{filtered.length}</span></p>
          <button
            type="button"
            onClick={() => {
              setCountry("Все");
              setSegment("Все");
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
          <p className="font-medium">По выбранным фильтрам клубов нет.</p>
          <p className="mt-1 text-sm text-muted-foreground">Попробуйте убрать часть фильтров или поискать по городу.</p>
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
                {g.items.map((c) => (
                  <li key={c.slug}>
                    <Link
                      href={`/business-clubs/${c.slug}/`}
                      className="card group flex h-full flex-col rounded-xl border bg-card p-5 transition-colors hover:border-brand/40"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1 font-medium text-brand">
                          <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                          {c.country}
                        </span>
                        <span className="truncate font-mono text-[11px]">{c.cities.slice(0, 2).join(", ")}</span>
                      </div>
                      <p className="mt-3 font-semibold leading-snug group-hover:text-brand">{c.title}</p>
                      <p className="mt-2 flex-1 text-sm text-muted-foreground">{c.short}</p>
                      <p className="mt-3 flex items-start gap-1.5 text-xs text-muted-foreground">
                        <Users className="mt-0.5 size-3.5 shrink-0 text-brand" aria-hidden="true" />
                        <span>{c.threshold}</span>
                      </p>
                      {c.formats.length > 0 && (
                        <p className="mt-3 flex flex-wrap gap-1.5">
                          {c.formats.slice(0, 3).map((f) => (
                            <span key={f} className="rounded-full border bg-background px-2 py-0.5 text-[11px] text-muted-foreground">
                              {f}
                            </span>
                          ))}
                        </p>
                      )}
                      <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand">
                        Условия и обзор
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
