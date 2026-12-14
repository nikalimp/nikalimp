"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, Globe, List, MapPin, Search, Sparkles, Trophy } from "lucide-react";

export type EventCardItem = {
  slug: string;
  name: string;
  title: string;
  short: string;
  category: string;
  country: string;
  city: string;
  format: string;
  month: number;
  startDate: string;
  endDate: string;
  datesLabel: string;
  datePrecision: "exact" | "typical";
  price: string;
  isFree: boolean;
  scale: string;
  organizer: string;
  prizePool?: string;
  topics: string[];
};

type MonthInfo = { num: number; name: string; short: string };

type Props = {
  items: EventCardItem[];
  categories: readonly string[];
  countries: readonly string[];
  months: readonly MonthInfo[];
};

export function EventsCalendar({ items, categories, countries, months }: Props) {
  const [category, setCategory] = useState<string>("Все");
  const [country, setCountry] = useState<string>("Все");
  const [selectedMonth, setSelectedMonth] = useState<number>(0); // 0 = все месяцы
  const [onlyFree, setOnlyFree] = useState(false);
  const [onlyOnline, setOnlyOnline] = useState(false);
  const [view, setView] = useState<"calendar" | "table">("calendar");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((e) => {
      if (category !== "Все" && e.category !== category) return false;
      if (country !== "Все" && e.country !== country) return false;
      if (selectedMonth !== 0 && e.month !== selectedMonth) return false;
      if (onlyFree && !e.isFree) return false;
      if (onlyOnline && e.format === "Офлайн") return false;
      if (!q) return true;
      const hay = [
        e.name,
        e.title,
        e.short,
        e.category,
        e.country,
        e.city,
        e.format,
        e.organizer,
        e.datesLabel,
        e.price,
        ...e.topics,
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [items, category, country, selectedMonth, onlyFree, onlyOnline, query]);

  // Счётчики по месяцам считаем с учётом всех фильтров, кроме самого месяца
  const monthCounts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const map = new Map<number, number>();
    for (const e of items) {
      if (category !== "Все" && e.category !== category) continue;
      if (country !== "Все" && e.country !== country) continue;
      if (onlyFree && !e.isFree) continue;
      if (onlyOnline && e.format === "Офлайн") continue;
      if (q) {
        const hay = [e.name, e.title, e.short, e.category, e.country, e.city, e.organizer, ...e.topics]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) continue;
      }
      map.set(e.month, (map.get(e.month) ?? 0) + 1);
    }
    return map;
  }, [items, category, country, onlyFree, onlyOnline, query]);

  const byMonth = useMemo(() => {
    return months
      .map((m) => ({
        ...m,
        items: filtered.filter((e) => e.month === m.num),
      }))
      .filter((g) => g.items.length > 0);
  }, [filtered, months]);

  const hasFilters =
    category !== "Все" ||
    country !== "Все" ||
    selectedMonth !== 0 ||
    onlyFree ||
    onlyOnline ||
    query.trim() !== "";

  function resetFilters() {
    setCategory("Все");
    setCountry("Все");
    setSelectedMonth(0);
    setOnlyFree(false);
    setOnlyOnline(false);
    setQuery("");
  }

  return (
    <div className="mt-8">
      <div className="mx-auto max-w-5xl space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <label htmlFor="events-search" className="sr-only">
              Поиск по мероприятиям и хакатонам
            </label>
            <input
              id="events-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Поиск по названию, городу, организатору или теме (SEO, ИИ, Python, хакатон)…"
              className="h-11 w-full rounded-xl border bg-background pl-10 pr-4 text-sm outline-none focus:border-ring focus:ring-[3px] focus:ring-ring/30"
            />
          </div>

          <div
            className="inline-flex shrink-0 self-center rounded-xl border bg-card p-1"
            role="group"
            aria-label="Режим отображения"
          >
            <button
              type="button"
              onClick={() => setView("calendar")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                view === "calendar"
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <CalendarDays className="size-3.5" aria-hidden="true" />
              Календарь
            </button>
            <button
              type="button"
              onClick={() => setView("table")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                view === "table"
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <List className="size-3.5" aria-hidden="true" />
              Таблица
            </button>
          </div>
        </div>

        {/* Категории */}
        <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label="Фильтр по направлению">
          {["Все", ...categories].map((c) => {
            const active = category === c;
            const cnt = c === "Все" ? items.length : items.filter((x) => x.category === c).length;
            return (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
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

        {/* Страны и быстрые переключатели */}
        <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label="Фильтр по стране и условиям">
          {["Все", ...countries].map((c) => {
            const active = country === c;
            return (
              <button
                key={c}
                type="button"
                onClick={() => setCountry(c)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "border-foreground bg-foreground text-background"
                    : "bg-background text-muted-foreground hover:border-foreground/40 hover:text-foreground"
                }`}
              >
                {c === "Все" ? "Все страны" : c}
              </button>
            );
          })}

          <span className="mx-1 hidden h-4 w-px bg-border sm:inline-block" aria-hidden="true" />

          <button
            type="button"
            onClick={() => setOnlyFree((v) => !v)}
            aria-pressed={onlyFree}
            className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
              onlyFree
                ? "border-brand bg-brand-bg text-brand"
                : "bg-background text-muted-foreground hover:border-brand/40 hover:text-foreground"
            }`}
          >
            <Sparkles className="size-3" aria-hidden="true" />
            Бесплатные
          </button>

          <button
            type="button"
            onClick={() => setOnlyOnline((v) => !v)}
            aria-pressed={onlyOnline}
            className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
              onlyOnline
                ? "border-brand bg-brand-bg text-brand"
                : "bg-background text-muted-foreground hover:border-brand/40 hover:text-foreground"
            }`}
          >
            <Globe className="size-3" aria-hidden="true" />
            Онлайн и гибрид
          </button>
        </div>

        {/* Полоса месяцев календаря */}
        <div
          className="grid grid-cols-4 gap-1.5 rounded-xl border bg-card p-2 sm:grid-cols-6 lg:grid-cols-13"
          role="group"
          aria-label="Выбор месяца"
        >
          <button
            type="button"
            onClick={() => setSelectedMonth(0)}
            className={`flex flex-col items-center justify-center rounded-lg px-2 py-2 text-xs font-medium transition-colors ${
              selectedMonth === 0
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:bg-accent hover:text-foreground"
            }`}
          >
            <span>Год</span>
            <span className="mt-0.5 font-mono text-[10px] opacity-80">{items.length}</span>
          </button>
          {months.map((m) => {
            const cnt = monthCounts.get(m.num) ?? 0;
            const active = selectedMonth === m.num;
            return (
              <button
                key={m.num}
                type="button"
                disabled={cnt === 0 && !active}
                onClick={() => setSelectedMonth(active ? 0 : m.num)}
                className={`flex flex-col items-center justify-center rounded-lg px-2 py-2 text-xs font-medium transition-colors ${
                  active
                    ? "border border-brand bg-brand-bg text-brand"
                    : cnt === 0
                      ? "cursor-not-allowed opacity-35"
                      : "text-foreground hover:bg-accent"
                }`}
              >
                <span>{m.short}</span>
                <span className="mt-0.5 font-mono text-[10px] opacity-80">{cnt}</span>
              </button>
            );
          })}
        </div>
      </div>

      {hasFilters && (
        <div className="mt-6 flex items-center justify-between text-sm text-muted-foreground">
          <p>
            Найдено событий: <span className="font-mono font-medium text-foreground">{filtered.length}</span>
          </p>
          <button type="button" onClick={resetFilters} className="text-brand hover:underline">
            Сбросить фильтры
          </button>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="mt-10 rounded-xl border bg-card p-8 text-center">
          <p className="font-medium">По выбранным фильтрам мероприятий нет.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Сбросьте часть фильтров или выберите другой месяц в календаре.
          </p>
        </div>
      ) : view === "table" ? (
        <div className="mt-8 overflow-x-auto rounded-xl border bg-card">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Месяц и даты</th>
                <th className="px-4 py-3 font-medium">Мероприятие</th>
                <th className="px-4 py-3 font-medium">Направление</th>
                <th className="px-4 py-3 font-medium">Город и формат</th>
                <th className="px-4 py-3 font-medium">Участие</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filtered.map((e) => (
                <tr key={e.slug} className="transition-colors hover:bg-accent/40">
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-muted-foreground">
                    {e.datesLabel}
                  </td>
                  <td className="px-4 py-3">
                    <Link href={`/events/${e.slug}/`} className="font-semibold text-foreground hover:text-brand">
                      {e.name}
                    </Link>
                    <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{e.short}</p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs">
                    <span className="rounded-full border bg-background px-2.5 py-0.5">{e.category}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                    {e.city} · {e.format}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs">
                    <span className={e.isFree ? "font-medium text-brand" : "text-muted-foreground"}>
                      {e.price}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-10 space-y-12">
          {byMonth.map((group) => (
            <section key={group.num} id={`month-${group.num}`}>
              <div className="flex items-baseline justify-between border-b pb-3">
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-xs uppercase tracking-wider text-brand">
                    {String(group.num).padStart(2, "0")}
                  </span>
                  <h2 className="text-2xl font-semibold tracking-tight">{group.name}</h2>
                </div>
                <span className="font-mono text-xs text-muted-foreground">
                  {group.items.length} {group.items.length === 1 ? "событие" : group.items.length < 5 ? "события" : "событий"}
                </span>
              </div>

              <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {group.items.map((e) => (
                  <li key={e.slug}>
                    <Link
                      href={`/events/${e.slug}/`}
                      className="card group flex h-full flex-col rounded-xl border bg-card p-5 transition-colors hover:border-brand/40"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1 rounded-md bg-brand-bg px-2 py-0.5 font-mono text-[11px] font-medium text-brand">
                          <CalendarDays className="size-3 shrink-0" aria-hidden="true" />
                          {e.datesLabel}
                        </span>
                        <span className="truncate text-[11px] text-muted-foreground">{e.format}</span>
                      </div>

                      <p className="mt-3 font-semibold leading-snug group-hover:text-brand">{e.name}</p>
                      <p className="mt-1 text-xs font-medium text-muted-foreground">{e.category}</p>
                      <p className="mt-2 flex-1 text-sm text-muted-foreground">{e.short}</p>

                      <div className="mt-4 space-y-1.5 border-t pt-3 text-xs text-muted-foreground">
                        <p className="flex items-center gap-1.5">
                          <MapPin className="size-3.5 shrink-0 text-brand" aria-hidden="true" />
                          <span className="truncate">
                            {e.country === "Онлайн / СНГ" ? e.city : `${e.country}, ${e.city}`}
                          </span>
                        </p>
                        {e.prizePool ? (
                          <p className="flex items-center gap-1.5 font-medium text-foreground">
                            <Trophy className="size-3.5 shrink-0 text-brand" aria-hidden="true" />
                            <span className="truncate">{e.prizePool}</span>
                          </p>
                        ) : (
                          <p className="truncate">{e.price}</p>
                        )}
                      </div>

                      {e.topics.length > 0 && (
                        <p className="mt-3 flex flex-wrap gap-1.5">
                          {e.topics.slice(0, 3).map((t) => (
                            <span
                              key={t}
                              className="rounded-full border bg-background px-2 py-0.5 text-[11px] text-muted-foreground"
                            >
                              {t}
                            </span>
                          ))}
                        </p>
                      )}

                      <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand">
                        Программа и условия
                        <ArrowRight
                          className="size-3.5 transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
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
