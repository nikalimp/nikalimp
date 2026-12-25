"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Search, Send } from "lucide-react";

export type PartnerCardItem = {
  slug: string;
  name: string;
  role: string;
  category: string;
  site?: string;
  siteHost?: string;
  telegram?: string;
  telegramHandle?: string;
  photo?: string;
  benefit?: string;
  projects: { slug: string; title: string }[];
};

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}

export function PartnerCatalog({ items, categories }: { items: PartnerCardItem[]; categories: readonly string[] }) {
  const [category, setCategory] = useState("Все");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((p) => {
      if (category !== "Все" && p.category !== category) return false;
      if (!q) return true;
      return [p.name, p.role, p.category, p.benefit ?? ""].join(" ").toLowerCase().includes(q);
    });
  }, [items, category, query]);

  return (
    <div className="mt-8">
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <label htmlFor="partners-search" className="sr-only">Поиск по партнёрам</label>
          <input
            id="partners-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск по имени или специализации…"
            className="h-11 w-full rounded-xl border bg-background pl-10 pr-4 text-sm outline-none focus:border-ring focus:ring-[3px] focus:ring-ring/30"
          />
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label="Фильтр по специализации">
          {["Все", ...categories].map((c) => {
            const active = category === c;
            const cnt = c === "Все" ? items.length : items.filter((x) => x.category === c).length;
            if (c !== "Все" && cnt === 0) return null;
            return (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                aria-pressed={active}
                className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  active ? "border-brand bg-brand-bg text-brand" : "bg-card text-muted-foreground hover:border-brand/40 hover:text-foreground"
                }`}
              >
                {c} <span className="ml-1 font-mono text-xs opacity-75">{cnt}</span>
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-10 rounded-xl border bg-card p-8 text-center">
          <p className="font-medium">По выбранным фильтрам партнёров нет.</p>
          <p className="mt-1 text-sm text-muted-foreground">Уберите фильтр или измените запрос.</p>
        </div>
      ) : (
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => (
            <li key={p.slug} className="card flex flex-col rounded-xl border bg-card p-5">
              <div className="flex items-center gap-3">
                {p.photo ? (
                  <img src={p.photo} alt={p.name} width={48} height={48} loading="lazy" className="size-12 rounded-full border object-cover" />
                ) : (
                  <span className="flex size-12 items-center justify-center rounded-full border bg-brand-bg font-mono text-xs font-semibold text-brand">{initials(p.name)}</span>
                )}
                <div className="min-w-0">
                  <p className="font-semibold leading-snug">{p.name}</p>
                  <p className="text-sm text-muted-foreground">{p.role}</p>
                </div>
              </div>
              <p className="mt-4 text-xs font-medium uppercase tracking-wider text-brand">{p.category}</p>
              {p.benefit && <p className="mt-2 text-sm text-muted-foreground">{p.benefit}</p>}
              {p.projects.length > 0 && (
                <div className="mt-3 text-sm">
                  <p className="text-xs text-muted-foreground">Совместные проекты</p>
                  <ul className="mt-1 space-y-0.5">
                    {p.projects.map((pr) => (
                      <li key={pr.slug}><Link href={`/cases/${pr.slug}/`} className="text-brand hover:underline">{pr.title}</Link></li>
                    ))}
                  </ul>
                </div>
              )}
              {(p.site || p.telegram) && (
                <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 pt-1 text-xs font-medium">
                  {p.telegram && p.telegramHandle && (
                    <a href={p.telegram} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-brand hover:underline">
                      <Send className="size-3.5" aria-hidden="true" />{p.telegramHandle}
                    </a>
                  )}
                  {p.site && (
                    <a href={p.site} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-muted-foreground hover:text-brand">
                      {p.siteHost}<ArrowUpRight className="size-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
