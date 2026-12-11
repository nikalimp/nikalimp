"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, ExternalLink, Loader2, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { accPost, numFmt, type AccountProject, type CollectionGroup, type CollectionPage, type SeoReport } from "@/lib/account";
import { cn } from "@/lib/utils";
import { useAccountCart } from "./account-cart";
import catalog from "../../../public/collection-catalog.json";

type CatalogEntry = {
  title: string;
  description: string;
  example?: string;
  tags: string[];
  projects?: { name: string; host: string; url: string }[];
};
const catalogMap = catalog as Record<string, CatalogEntry>;
const catalogEntries = Object.entries(catalogMap) as [string, CatalogEntry][];

type SeoFilter = "all" | "yandex" | "google";

type GeneratedIdea = {
  id: string;
  title: string;
  pagesRange: string;
  formula: string;
  description: string;
};

const PAGE_ESTIMATES: Record<string, { range: string; formula: string }> = {
  glossary: { range: "50⁠–⁠120 стр.", formula: "30⁠–⁠50 базовых терминов + 20⁠–⁠70 узких понятий ниши" },
  comparisons: { range: "30⁠–⁠80 стр.", formula: "попарные сравнения ключевых решений, брендов или технологий («X vs Y»)" },
  "service-areas": { range: "25⁠–⁠150 стр.", formula: "ключевые услуги × города, районы или локации работы" },
  "product-profiles": { range: "40⁠–⁠200 стр.", formula: "отдельная карточка на каждую модель, материал или позицию каталога" },
  calculators: { range: "10⁠–⁠30 стр.", formula: "интерактивные расчёты стоимости, объёма, сроков и конвертеры" },
  templates: { range: "20⁠–⁠60 стр.", formula: "готовые шаблоны документов, чеклистов и бланков под задачи клиентов" },
  scenarios: { range: "25⁠–⁠70 стр.", formula: "страницы решений под конкретные задачи, отрасли и роли заказчиков" },
  tools: { range: "40⁠–⁠150 стр.", formula: "карточки профильных сервисов, программ и решений с разбором плюсов и цен" },
  places: { range: "30⁠–⁠120 стр.", formula: "карточки объектов, ЖК, площадок или маршрутов с характеристиками" },
  specialists: { range: "15⁠–⁠60 стр.", formula: "профили экспертов, команд или направлений с опытом и портфолио" },
  integrations: { range: "30⁠–⁠100 стр.", formula: "связки популярных сервисов и систем с инструкциями по подключению" },
  compatibility: { range: "50⁠–⁠250 стр.", formula: "матрица совместимости моделей, узлов и расходников" },
  "site-examples": { range: "30⁠–⁠100 стр.", formula: "разборы удачных примеров, кейсов и решений по поднишам" },
  courses: { range: "15⁠–⁠50 стр.", formula: "отдельные страницы программ, модулей и учебных траекторий" },
  recipes: { range: "40⁠–⁠150 стр.", formula: "карточки рецептов, техкарт или схем с нормами и заменами" },
  plugins: { range: "30⁠–⁠90 стр.", formula: "каталог расширений, модулей и коннекторов с инструкциями" },
  startups: { range: "50⁠–⁠200 стр.", formula: "карточки компаний и проектов сегмента с разбором моделей" },
  "design-systems": { range: "20⁠–⁠50 стр.", formula: "разбор систем, гайдлайнов и компонентных библиотек" },
  "ui-libraries": { range: "25⁠–⁠70 стр.", formula: "каталог UI-библиотек, паттернов и готовых блоков" },
  "art-direction": { range: "30⁠–⁠80 стр.", formula: "энциклопедия визуальных стилей и приёмов с примерами" },
  fonts: { range: "40⁠–⁠120 стр.", formula: "страницы шрифтов с превью, лицензиями и парами" },
};

function formatDate(iso: string) {
  return iso.slice(2, 10).split("-").reverse().join("/");
}

function pageMetric(p: CollectionPage, source: SeoFilter): { impressions: number; clicks: number; position: number | null } {
  if (source === "yandex") {
    return p.yandex ? { impressions: p.yandex.impressions, clicks: p.yandex.clicks, position: p.yandex.position || null } : { impressions: 0, clicks: 0, position: null };
  }
  if (source === "google") {
    return p.google ? { impressions: p.google.impressions, clicks: p.google.clicks, position: p.google.position || null } : { impressions: 0, clicks: 0, position: null };
  }
  return { impressions: p.impressions, clicks: p.clicks, position: p.position ?? null };
}

function buildProjectIdeas(
  project: AccountProject,
  syncedTypes: Set<string>,
  report?: SeoReport | null,
): GeneratedIdea[] {
  const category = project.category ?? "";
  const brand = project.name?.trim() || project.host;
  const topQueries = (report?.sources ?? [])
    .flatMap((s) => s.queries ?? [])
    .map((q) => q.query.trim())
    .filter((q) => q.length >= 4)
    .slice(0, 6);

  const candidates = catalogEntries.filter(([id]) => !syncedTypes.has(id));
  const byCategory = candidates.filter(([, info]) => (category && info.tags.includes(category)) || info.tags.includes("*"));
  const fallback = candidates.filter(([id]) => !byCategory.some(([matchedId]) => matchedId === id));
  const pool = [...byCategory, ...fallback];

  const picked = pool.slice(0, 3);
  return picked.map(([id, info], idx) => {
    const est = PAGE_ESTIMATES[id] ?? { range: "30⁠–⁠80 стр.", formula: "карточки элементов справочника + страницы категорий" };
    const queryHint = topQueries[idx] ? ` С опорой на спрос вроде «${topQueries[idx]}».` : "";
    const descHint = project.description?.trim()
      ? ` Адаптируется под специфику ${brand}.`
      : ` Для домена ${project.host}.`;
    return {
      id,
      title: info.title,
      pagesRange: est.range,
      formula: est.formula,
      description: `${info.description}${descHint}${queryHint}`,
    };
  });
}

function CustomCollectionForm({ projectId }: { projectId: number }) {
  const [idea, setIdea] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const note = idea.trim();
    if (!note) {
      setError("Опишите идею коллекции.");
      return;
    }
    setState("busy");
    setError("");
    try {
      await accPost("collection_idea", { title: "", note, project_id: projectId });
      setState("sent");
      setIdea("");
    } catch (err) {
      setError((err as Error).message || "Не удалось отправить заявку.");
      setState("idle");
    }
  }

  return (
    <section aria-label="Заказать свою коллекцию" className="flex flex-col rounded-xl border bg-card p-5">
      <h2 className="text-base font-semibold">Своя идея коллекции</h2>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        Опишите, какой справочник, каталог или подборку страниц хотите добавить на сайт. Подготовим структуру, макет и подключим к аналитике кабинета.
      </p>
      {state === "sent" ? (
        <div className="mt-4 space-y-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs">
          <p className="font-medium text-emerald-700 dark:text-emerald-300">Заявка на разработку коллекции отправлена.</p>
          <Button type="button" size="sm" variant="outline" onClick={() => setState("idle")}>
            Отправить ещё одну идею
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-4 flex flex-1 flex-col gap-3">
          <textarea
            rows={4}
            value={idea}
            disabled={state === "busy"}
            onChange={(e) => {
              setIdea(e.target.value);
              if (error) setError("");
            }}
            placeholder="Например: справочник материалов с таблицей характеристик, фильтрами и страницей под каждый материал…"
            aria-label="Описание идеи коллекции"
            className="w-full flex-1 rounded-lg border bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
          />
          {error && (
            <p role="alert" className="text-xs text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
          <div>
            <Button type="submit" size="sm" disabled={state === "busy" || !idea.trim()}>
              {state === "busy" && <Loader2 className="size-3.5 animate-spin" />}
              Заказать разработку
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}

function CollectionIdeaGenerator({
  project,
  syncedTypes,
  report,
}: {
  project: AccountProject;
  syncedTypes: Set<string>;
  report?: SeoReport | null;
}) {
  const storageKey = `nikalimp_collection_ideas_v1_${project.id}`;
  const [ideas, setIdeas] = useState<GeneratedIdea[] | null>(null);
  const [ordered, setOrdered] = useState<Record<string, "busy" | "sent">>({});
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as GeneratedIdea[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setIdeas(parsed);
          return;
        }
      }
    } catch {
      // ignore storage errors
    }
    setIdeas(null);
  }, [storageKey]);

  function generate() {
    const generated = buildProjectIdeas(project, syncedTypes, report);
    setIdeas(generated);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(generated));
    } catch {
      // ignore storage errors
    }
  }

  async function orderIdea(item: GeneratedIdea) {
    setOrdered((prev) => ({ ...prev, [item.id]: "busy" }));
    setError("");
    try {
      await accPost("collection_idea", {
        title: item.title,
        pages: item.pagesRange,
        note: `${item.description} Расчёт объёма: ${item.formula}.`,
        project_id: project.id,
      });
      setOrdered((prev) => ({ ...prev, [item.id]: "sent" }));
    } catch (err) {
      setError((err as Error).message || "Не удалось отправить заявку.");
      setOrdered((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  }

  return (
    <section aria-label="Генерация идей коллекций" className="flex flex-col rounded-xl border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">Генерация идей новых коллекций</h2>
        <Badge variant="outline" className="text-[11px]">
          {ideas ? "Генерация использована" : "1 генерация на проект"}
        </Badge>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        Подберём новые форматы коллекций под вашу нишу с прогнозом потенциального числа внутренних страниц для роста SEO и GEO.
      </p>

      {!ideas ? (
        <div className="mt-4 flex flex-1 flex-col items-start justify-between gap-4 rounded-lg border border-dashed bg-muted/20 p-4">
          <p className="text-xs text-muted-foreground">
            Учитываем категорию бизнеса, уже внедрённые разделы из паспорта и поисковый спрос проекта <strong className="text-foreground">{project.host}</strong>.
          </p>
          <Button type="button" size="sm" onClick={generate}>
            <Sparkles className="size-3.5" />
            Сгенерировать идеи
          </Button>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {ideas.map((item) => {
            const st = ordered[item.id];
            return (
              <div key={item.id} className="rounded-lg border bg-background p-3.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="text-sm font-medium">{item.title}</h3>
                  <Badge variant="outline" className="border-brand/30 bg-brand-bg text-[11px] font-medium text-brand tabular-nums">
                    Прогноз: {item.pagesRange}
                  </Badge>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.description}</p>
                <p className="mt-1 text-[11px] text-muted-foreground/80">Объём: {item.formula}.</p>
                <div className="mt-3">
                  <Button
                    type="button"
                    size="sm"
                    variant={st === "sent" ? "outline" : "default"}
                    disabled={st === "busy" || st === "sent"}
                    onClick={() => void orderIdea(item)}
                  >
                    {st === "busy" ? <Loader2 className="size-3.5 animate-spin" /> : st === "sent" ? <Check className="size-3.5" /> : null}
                    {st === "sent" ? "Заявка отправлена" : "Заказать разработку"}
                  </Button>
                </div>
              </div>
            );
          })}
          {error && (
            <p role="alert" className="text-xs text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

export function CollectionCards({
  project,
  syncedCollections,
  report,
}: {
  project?: AccountProject | null;
  syncedCollections?: CollectionGroup[];
  report?: SeoReport | null;
}) {
  const state = useAccountCart();
  const [source, setSource] = useState<SeoFilter>("all");
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const category = project?.category;

  const syncedTypes = useMemo(() => {
    const set = new Set<string>();
    for (const g of syncedCollections ?? []) {
      if (g.type) set.add(g.type);
      if (g.id) set.add(g.id);
    }
    return set;
  }, [syncedCollections]);

  const hasSplit = useMemo(
    () => (syncedCollections ?? []).some((g) => g.pages.some((p) => Boolean(p.yandex || p.google))),
    [syncedCollections],
  );

  const summary = useMemo(() => {
    let pages = 0;
    let impressions = 0;
    let clicks = 0;
    for (const g of syncedCollections ?? []) {
      pages += g.totalPages ?? g.pages.length;
      for (const p of g.pages) {
        const m = pageMetric(p, source);
        impressions += m.impressions;
        clicks += m.clicks;
      }
    }
    return { groups: syncedCollections?.length ?? 0, pages, impressions, clicks };
  }, [syncedCollections, source]);

  if (!state?.projectId || !project) {
    return <p className="text-sm text-muted-foreground">Добавьте проект, чтобы посмотреть коллекции и рекомендации.</p>;
  }
  const cart = state;

  const active = cart.items.filter((item) => item.projectId === cart.projectId);
  const available = catalogEntries.filter(([id]) => !syncedTypes.has(id));
  const recommendations = available.filter(
    ([id, info]) => info.tags.includes("*") || (category && info.tags.includes(category)) || active.some((item) => item.item === id && item.phase),
  );
  const other = available.filter(([id]) => !recommendations.some(([matchedId]) => matchedId === id));
  const q = query.trim().toLowerCase();

  function recommendationCards(list: [string, CatalogEntry][]) {
    return (
      <ul className="grid gap-3 lg:grid-cols-2">
        {list.map(([id, info]) => {
          const row = active.find((item) => item.item === id);
          const canOrder = row?.phase !== "working" && row?.phase !== "selected";
          const label =
            row?.phase === "selected"
              ? "Добавление заказано"
              : row?.phase === "working"
                ? "Добавление в процессе"
                : "Добавить";
          return (
            <li key={id} className="flex flex-col gap-3 rounded-xl border bg-card p-4">
              <div className="font-medium">{info.title}</div>
              <p className="text-sm text-muted-foreground">{info.description}</p>
              {row?.phase === "finished" && row.finishedAt && (
                <p className="text-sm font-medium text-brand">Добавлено {formatDate(row.finishedAt)}</p>
              )}
              <div className="mt-auto flex flex-wrap items-center gap-3">
                <Button size="sm" variant="outline" disabled={!cart.loaded || cart.busy || !canOrder} onClick={() => void cart.change(id, "choose")}>
                  {label}
                </Button>
                {info.projects && info.projects.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span>Примеры:</span>
                    {info.projects.slice(0, 3).map((ex) => (
                      <a
                        key={ex.url}
                        className="text-brand underline underline-offset-4"
                        href={ex.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {ex.host}
                      </a>
                    ))}
                  </div>
                ) : (
                  info.example && (
                    <a className="text-sm text-brand underline underline-offset-4" href={info.example}>
                      Пример
                    </a>
                  )
                )}
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div className="space-y-8">
      <section aria-label="Добавлены" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Добавлены</h2>
          {summary.groups > 0 && (
            <span className="text-xs text-muted-foreground tabular-nums">
              По паспорту проекта: {numFmt.format(summary.groups)} · {numFmt.format(summary.pages)} стр.
            </span>
          )}
        </div>

        {syncedCollections && syncedCollections.length > 0 ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
              <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground tabular-nums">
                <span>
                  Коллекций: <strong className="text-foreground">{numFmt.format(summary.groups)}</strong>
                </span>
                <span>
                  Внутренних страниц: <strong className="text-foreground">{numFmt.format(summary.pages)}</strong>
                </span>
                <span>
                  Показы (28 дн.): <strong className="text-foreground">{numFmt.format(summary.impressions)}</strong>
                </span>
                <span>
                  Клики (28 дн.): <strong className="text-foreground">{numFmt.format(summary.clicks)}</strong>
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Поиск страницы или URL…"
                  aria-label="Поиск по страницам коллекций"
                  className="h-8 w-52 rounded-lg border bg-background px-2.5 text-xs outline-none focus:border-brand"
                />
                {hasSplit && (
                  <div className="inline-flex rounded-lg border bg-background p-0.5 text-xs" role="group" aria-label="Источник статистики">
                    {(
                      [
                        ["all", "Все"],
                        ["yandex", "Яндекс"],
                        ["google", "Google"],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setSource(id)}
                        className={cn(
                          "rounded-md px-2.5 py-1 transition-colors",
                          source === id ? "bg-foreground text-background font-medium" : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-4">
              {syncedCollections.map((group) => {
                const key = group.id ?? group.name;
                const matched = q
                  ? group.pages.filter((p) => p.title.toLowerCase().includes(q) || p.url.toLowerCase().includes(q))
                  : group.pages;
                if (q && matched.length === 0) return null;

                const sorted = [...matched].sort((a, b) => {
                  const ma = pageMetric(a, source);
                  const mb = pageMetric(b, source);
                  return mb.clicks - ma.clicks || mb.impressions - ma.impressions || a.title.localeCompare(b.title, "ru");
                });

                let sumImp = 0;
                let sumClicks = 0;
                let posWeight = 0;
                let posSum = 0;
                for (const p of sorted) {
                  const m = pageMetric(p, source);
                  sumImp += m.impressions;
                  sumClicks += m.clicks;
                  if (m.position && m.position > 0) {
                    const w = m.impressions > 0 ? m.impressions : 1;
                    posWeight += w;
                    posSum += m.position * w;
                  }
                }
                const avgPos = posWeight > 0 ? Math.round((posSum / posWeight) * 10) / 10 : null;
                const isOpen = Boolean(q) || Boolean(expanded[key]);
                const visible = isOpen ? sorted : sorted.slice(0, 15);

                const catalogKey = group.type && catalogMap[group.type] ? group.type : group.id && catalogMap[group.id] ? group.id : null;
                const info = catalogKey ? catalogMap[catalogKey] : null;
                const row = catalogKey ? active.find((item) => item.item === catalogKey) : undefined;
                const canOrder = row?.phase !== "working" && row?.phase !== "selected";
                const updateLabel =
                  row?.phase === "selected"
                    ? "Обновление выбрано"
                    : row?.phase === "working"
                      ? "Обновление в процессе"
                      : "Обновить";

                const totalCount = q ? sorted.length : (group.totalPages ?? sorted.length);
                const isTruncated = !q && Boolean(group.totalPages && group.totalPages > sorted.length);
                return (
                  <article key={key} className="overflow-hidden rounded-xl border bg-card">
                    <div className="flex flex-col gap-3 border-b p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-semibold">{group.name}</h3>
                            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 tabular-nums">
                              {numFmt.format(totalCount)} стр.
                            </span>
                            {group.prefix && <span className="font-mono text-[11px] text-muted-foreground">{group.prefix}</span>}
                          </div>
                          {info?.description && <p className="text-xs text-muted-foreground">{info.description}</p>}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {catalogKey && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={!cart.loaded || cart.busy || !canOrder}
                              onClick={() => void cart.change(catalogKey, "choose")}
                            >
                              {updateLabel}
                            </Button>
                          )}
                          {group.prefix && (
                            <a
                              className="inline-flex items-center gap-1 text-xs text-brand underline underline-offset-4"
                              href={`https://${project.host}${group.prefix}`}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Открыть на сайте
                              <ExternalLink className="size-3" />
                            </a>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground tabular-nums">
                        <span>
                          Показы: <strong className="text-foreground">{numFmt.format(sumImp)}</strong>
                        </span>
                        <span>
                          Клики: <strong className="text-foreground">{numFmt.format(sumClicks)}</strong>
                        </span>
                        {avgPos !== null && (
                          <span>
                            Ср. позиция: <strong className="text-foreground">{avgPos.toFixed(1)}</strong>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b bg-muted/20 text-left text-xs text-muted-foreground">
                            <th className="px-4 py-2 font-normal">Внутренняя страница</th>
                            <th className="px-4 py-2 text-right font-normal">Показы</th>
                            <th className="px-4 py-2 text-right font-normal">Клики</th>
                            <th className="px-4 py-2 text-right font-normal">Позиция</th>
                          </tr>
                        </thead>
                        <tbody>
                          {visible.map((p) => {
                            const m = pageMetric(p, source);
                            const href = `https://${project.host}${p.url}`;
                            return (
                              <tr key={p.url} className="border-b last:border-0 hover:bg-muted/30">
                                <td className="px-4 py-2.5">
                                  <a
                                    href={href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-medium hover:text-brand hover:underline"
                                  >
                                    <span>{p.title}</span>
                                    <ExternalLink className="size-3 shrink-0 text-muted-foreground" />
                                  </a>
                                  <div className="font-mono text-[11px] text-muted-foreground">{p.url}</div>
                                </td>
                                <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
                                  <div>{numFmt.format(m.impressions)}</div>
                                  {source === "all" && (p.yandex || p.google) && (
                                    <div className="text-[10px] text-muted-foreground/80">
                                      {p.yandex ? `Я ${numFmt.format(p.yandex.impressions)}` : ""}
                                      {p.yandex && p.google ? " · " : ""}
                                      {p.google ? `G ${numFmt.format(p.google.impressions)}` : ""}
                                    </div>
                                  )}
                                </td>
                                <td className="px-4 py-2.5 text-right tabular-nums">
                                  <div className="font-medium">{numFmt.format(m.clicks)}</div>
                                  {source === "all" && (p.yandex || p.google) && (
                                    <div className="text-[10px] text-muted-foreground/80">
                                      {p.yandex ? `Я ${numFmt.format(p.yandex.clicks)}` : ""}
                                      {p.yandex && p.google ? " · " : ""}
                                      {p.google ? `G ${numFmt.format(p.google.clicks)}` : ""}
                                    </div>
                                  )}
                                </td>
                                <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
                                  {m.position && m.position > 0 ? m.position.toFixed(1) : "—"}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {!q && sorted.length > 15 && (
                      <div className="flex flex-wrap items-center justify-center gap-3 border-t px-4 py-2 text-center">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setExpanded((prev) => ({ ...prev, [key]: !prev[key] }))}
                          className="text-xs text-muted-foreground hover:text-foreground"
                        >
                          {isOpen ? "Свернуть до топ-15" : `Показать все ${numFmt.format(sorted.length)} страниц${isTruncated ? " с аналитикой" : ""}`}
                        </Button>
                        {isTruncated && (
                          <span className="text-[11px] text-muted-foreground">
                            Всего в коллекции {numFmt.format(totalCount)} стр.
                          </span>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </>
        ) : (
          <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
            В паспорте проекта пока нет добавленных коллекций. Выберите подходящие форматы в рекомендациях ниже или закажите разработку своей идеи.
          </p>
        )}
      </section>

      <section aria-label="Рекомендации">
        <h2 className="mb-3 text-lg font-semibold">Рекомендации</h2>
        {!category && (
          <p className="mb-3 text-sm text-muted-foreground">
            Укажите категорию бизнеса в настройках профиля, чтобы получить более точные рекомендации.
          </p>
        )}
        {recommendations.length ? (
          recommendationCards(recommendations)
        ) : (
          <p className="text-sm text-muted-foreground">Все рекомендации по вашей категории уже добавлены в проект.</p>
        )}
        {other.length > 0 && (
          <details className="mt-4">
            <summary className="cursor-pointer text-sm font-medium text-brand">Другие коллекции</summary>
            <div className="mt-3">{recommendationCards(other)}</div>
          </details>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <CustomCollectionForm projectId={project.id} />
        <CollectionIdeaGenerator project={project} syncedTypes={syncedTypes} report={report} />
      </div>
    </div>
  );
}
