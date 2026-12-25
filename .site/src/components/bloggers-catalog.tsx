"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, MapPin, Search, Users } from "lucide-react";

export type BloggerCardItem = {
  slug: string;
  kind: "ugc" | "channel";
  name: string;
  short: string;
  topics: string[];
  language: string;
  city: string;
  platform: string;
  audience: string;
  checked: string;
};

const KINDS = [
  { id: "ugc", label: "UGC-авторы", hint: "Снимают UGC и рекламные ролики для брендов" },
  { id: "channel", label: "Каналы для рекламы", hint: "Telegram-каналы, где можно купить размещение" },
] as const;

const norm = (s: string) => s.replace(/ /g, " ");
const ru = (d: string) => d.split("-").reverse().join(".");

export function BloggersCatalog({ items }: { items: BloggerCardItem[] }) {
  const [kind, setKind] = useState<string>("Все");
  const [topic, setTopic] = useState("Все");
  const [query, setQuery] = useState("");

  const inKind = useMemo(() => (kind === "Все" ? items : items.filter((i) => i.kind === kind)), [items, kind]);
  const topics = useMemo(() => {
    const count = new Map<string, number>();
    for (const i of inKind) for (const t of i.topics) count.set(norm(t), (count.get(norm(t)) ?? 0) + 1);
    return [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ru"));
  }, [inKind]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return inKind.filter((c) => {
      if (topic !== "Все" && !c.topics.some((t) => norm(t) === topic)) return false;
      if (!q) return true;
      return [c.name, c.short, c.city, c.platform, ...c.topics].join(" ").toLowerCase().includes(q);
    });
  }, [inKind, topic, query]);

  const hasFilters = kind !== "Все" || topic !== "Все" || query.trim() !== "";
  const chip = (active: boolean) =>
    `rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${active ? "border-brand bg-brand-bg text-brand" : "bg-card text-muted-foreground hover:border-brand/40 hover:text-foreground"}`;

  return (
    <div className="mt-8">
      <div className="mx-auto max-w-4xl space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <label htmlFor="bloggers-search" className="sr-only">Поиск по авторам и каналам</label>
          <input
            id="bloggers-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск по имени, нише, городу или площадке…"
            className="h-11 w-full rounded-xl border bg-background pl-10 pr-4 text-sm outline-none focus:border-ring focus:ring-[3px] focus:ring-ring/30"
          />
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label="Фильтр по типу">
          {[{ id: "Все", label: "Все" }, ...KINDS].map((k) => (
            <button key={k.id} type="button" onClick={() => { setKind(k.id); setTopic("Все"); }} className={chip(kind === k.id)}>
              {k.label}{" "}
              <span className="ml-1 font-mono text-xs opacity-75">{k.id === "Все" ? items.length : items.filter((x) => x.kind === k.id).length}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label="Фильтр по нише">
          {[["Все", inKind.length] as const, ...topics].map(([t, n]) => (
            <button key={t} type="button" onClick={() => setTopic(t)} className={`${chip(topic === t)} !px-3 !py-1 !text-xs`}>
              {t === "Все" ? "Все ниши" : t} <span className="ml-1 font-mono opacity-75">{n}</span>
            </button>
          ))}
        </div>
      </div>

      {hasFilters && (
        <div className="mt-6 flex items-center justify-between text-sm text-muted-foreground">
          <p>Найдено: <span className="font-mono font-medium text-foreground">{filtered.length}</span></p>
          <button type="button" onClick={() => { setKind("Все"); setTopic("Все"); setQuery(""); }} className="text-brand hover:underline">
            Сбросить фильтры
          </button>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="mt-10 rounded-xl border bg-card p-8 text-center">
          <p className="font-medium">По выбранным фильтрам никого нет.</p>
          <p className="mt-1 text-sm text-muted-foreground">Уберите часть фильтров или поищите по другой нише.</p>
        </div>
      ) : (
        <div className="mt-10 space-y-12">
          {KINDS.map((k) => {
            const group = filtered.filter((c) => c.kind === k.id);
            if (!group.length) return null;
            return (
              <section key={k.id} id={k.id}>
                <div className="flex items-baseline justify-between border-b pb-3">
                  <h2 className="text-2xl font-semibold tracking-tight">{k.label}</h2>
                  <span className="font-mono text-xs text-muted-foreground">{group.length}</span>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{k.hint}</p>
                <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {group.map((c) => (
                    <li key={c.slug}>
                      <Link href={`/bloggers/${c.slug}/`} className="card group flex h-full flex-col rounded-xl border bg-card p-5 transition-colors hover:border-brand/40">
                        <p className="inline-flex items-center gap-1 text-xs font-medium text-brand">
                          {c.kind === "ugc" && c.city ? <MapPin className="size-3.5 shrink-0" aria-hidden="true" /> : null}
                          {c.kind === "ugc" ? c.city || "UGC" : `${c.platform} · ${c.language}`}
                        </p>
                        <p className="mt-3 font-semibold leading-snug group-hover:text-brand">{c.name}</p>
                        <p className="mt-2 flex-1 text-sm text-muted-foreground">{c.short}</p>
                        {c.audience && (
                          <p className="mt-3 flex items-start gap-1.5 text-xs text-muted-foreground">
                            <Users className="mt-0.5 size-3.5 shrink-0 text-brand" aria-hidden="true" />
                            <span>{c.audience}{c.checked ? `, проверено ${ru(c.checked)}` : ""}</span>
                          </p>
                        )}
                        <p className="mt-3 flex flex-wrap gap-1.5">
                          {c.topics.slice(0, 3).map((t) => (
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
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
