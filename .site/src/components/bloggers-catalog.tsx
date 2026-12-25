"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Search, Users } from "lucide-react";

export type BloggerCardItem = {
  slug: string;
  name: string;
  short: string;
  topics: string[];
  language: string;
  platform: string;
  audience: string;
  checked: string;
};

type Props = { items: BloggerCardItem[]; topics: readonly string[] };

const norm = (s: string) => s.replace(/ /g, " ");

export function BloggersCatalog({ items, topics }: Props) {
  const [topic, setTopic] = useState("Все");
  const [language, setLanguage] = useState("Все");
  const [query, setQuery] = useState("");
  const languages = useMemo(() => [...new Set(items.map((i) => i.language))], [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((c) => {
      if (topic !== "Все" && !c.topics.some((t) => norm(t) === norm(topic))) return false;
      if (language !== "Все" && c.language !== language) return false;
      if (!q) return true;
      return [c.name, c.short, c.platform, ...c.topics].join(" ").toLowerCase().includes(q);
    });
  }, [items, topic, language, query]);

  const hasFilters = topic !== "Все" || language !== "Все" || query.trim() !== "";
  const chip = (active: boolean) =>
    `rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${active ? "border-brand bg-brand-bg text-brand" : "bg-card text-muted-foreground hover:border-brand/40 hover:text-foreground"}`;

  return (
    <div className="mt-8">
      <div className="mx-auto max-w-4xl space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <label htmlFor="bloggers-search" className="sr-only">Поиск по блогерам и каналам</label>
          <input
            id="bloggers-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск по названию, теме или площадке…"
            className="h-11 w-full rounded-xl border bg-background pl-10 pr-4 text-sm outline-none focus:border-ring focus:ring-[3px] focus:ring-ring/30"
          />
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label="Фильтр по теме">
          {["Все", ...topics].map((t) => (
            <button key={t} type="button" onClick={() => setTopic(t)} className={chip(topic === t)}>
              {t}{" "}
              <span className="ml-1 font-mono text-xs opacity-75">
                {t === "Все" ? items.length : items.filter((x) => x.topics.some((y) => norm(y) === norm(t))).length}
              </span>
            </button>
          ))}
        </div>
        {languages.length > 1 && (
          <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label="Фильтр по языку">
            {["Все", ...languages].map((l) => (
              <button key={l} type="button" onClick={() => setLanguage(l)} className={chip(language === l)}>
                {l === "Все" ? "Все языки" : l}
              </button>
            ))}
          </div>
        )}
      </div>

      {hasFilters && (
        <div className="mt-6 flex items-center justify-between text-sm text-muted-foreground">
          <p>Найдено: <span className="font-mono font-medium text-foreground">{filtered.length}</span></p>
          <button type="button" onClick={() => { setTopic("Все"); setLanguage("Все"); setQuery(""); }} className="text-brand hover:underline">
            Сбросить фильтры
          </button>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="mt-10 rounded-xl border bg-card p-8 text-center">
          <p className="font-medium">По выбранным фильтрам никого нет.</p>
          <p className="mt-1 text-sm text-muted-foreground">Уберите часть фильтров или поищите по теме.</p>
        </div>
      ) : (
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((c) => (
            <li key={c.slug}>
              <Link href={`/bloggers/${c.slug}/`} className="card group flex h-full flex-col rounded-xl border bg-card p-5 transition-colors hover:border-brand/40">
                <p className="text-xs font-medium text-brand">{c.platform} · {c.language}</p>
                <p className="mt-3 font-semibold leading-snug group-hover:text-brand">{c.name}</p>
                <p className="mt-2 flex-1 text-sm text-muted-foreground">{c.short}</p>
                <p className="mt-3 flex items-start gap-1.5 text-xs text-muted-foreground">
                  <Users className="mt-0.5 size-3.5 shrink-0 text-brand" aria-hidden="true" />
                  <span>{c.audience}, проверено {c.checked.split("-").reverse().join(".")}</span>
                </p>
                <p className="mt-3 flex flex-wrap gap-1.5">
                  {c.topics.map((t) => (
                    <span key={t} className="rounded-full border bg-background px-2 py-0.5 text-[11px] text-muted-foreground">{t}</span>
                  ))}
                </p>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand">
                  Карточка
                  <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
