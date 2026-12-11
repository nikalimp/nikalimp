"use client";

import { useMemo, useState } from "react";
import { Calendar, Check, ChevronLeft, ChevronRight, ExternalLink, FolderKanban, LayoutList, Loader2, MessageSquare, Newspaper, Send, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { OrderButton } from "./order-banner";
import { SocialChannelsPanel } from "./social-channels";
import { accPost, numFmt, type BlogItem, type CollectionGroup, type CollectionPage, type NewsItem, type SocialChannel } from "@/lib/account";
import { cn } from "@/lib/utils";

const STATUS_LABEL: Record<string, { label: string; cls: string; dot: string }> = {
  published: { label: "Опубликовано", cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400", dot: "bg-emerald-500" },
  ready: { label: "Готово к выходу", cls: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400", dot: "bg-sky-500" },
  writing: { label: "На согласовании", cls: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400", dot: "bg-amber-500" },
  refresh: { label: "На доработке", cls: "border-orange-500/30 bg-orange-500/10 text-orange-700 dark:text-orange-400", dot: "bg-orange-500" },
  scheduled: { label: "Запланировано", cls: "border-brand/30 bg-brand-bg text-brand", dot: "bg-brand" },
  planned: { label: "Запланировано", cls: "border-brand/30 bg-brand-bg text-brand", dot: "bg-brand" },
  draft: { label: "Черновик", cls: "border-border bg-muted text-muted-foreground", dot: "bg-muted-foreground" },
};

const WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

function monthKeyFromIso(iso: string): string {
  return iso.slice(0, 7);
}

function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function formatMonthTitle(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  const label = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("ru-RU", { month: "long", year: "numeric", timeZone: "UTC" });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function buildCalendarDays(ym: string): { iso: string; day: number; inMonth: boolean }[] {
  const [y, m] = ym.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const startOffset = (first.getUTCDay() + 6) % 7; // Пн = 0
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
  const cells: { iso: string; day: number; inMonth: boolean }[] = [];
  for (let i = 0; i < totalCells; i++) {
    const d = new Date(Date.UTC(y, m - 1, 1 - startOffset + i));
    const iso = d.toISOString().slice(0, 10);
    cells.push({
      iso,
      day: d.getUTCDate(),
      inMonth: d.getUTCMonth() === m - 1,
    });
  }
  return cells;
}

function fmtDay(iso: string): { day: string; month: string } {
  try {
    const d = new Date(iso);
    return {
      day: d.toLocaleDateString("ru-RU", { day: "2-digit" }),
      month: d.toLocaleDateString("ru-RU", { month: "short" }),
    };
  } catch {
    return { day: iso.slice(8, 10), month: iso.slice(5, 7) };
  }
}

function EmptyState({
  icon: Icon,
  title,
  description,
  kind,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  kind: string;
}) {
  return (
    <div className="rounded-xl border bg-card p-8 text-center">
      <span className="mx-auto mb-3 flex size-10 items-center justify-center rounded-lg border bg-background text-muted-foreground">
        <Icon className="size-5" />
      </span>
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-muted-foreground">{description}</p>
      <div className="mt-5 flex justify-center">
        <OrderButton kind={kind} label="Заказать настройку" />
      </div>
    </div>
  );
}

type SeoFilter = "all" | "yandex" | "google";

function pageMetric(p: CollectionPage, source: SeoFilter): { impressions: number; clicks: number; position: number | null } {
  if (source === "yandex") {
    return p.yandex ? { impressions: p.yandex.impressions, clicks: p.yandex.clicks, position: p.yandex.position || null } : { impressions: 0, clicks: 0, position: null };
  }
  if (source === "google") {
    return p.google ? { impressions: p.google.impressions, clicks: p.google.clicks, position: p.google.position || null } : { impressions: 0, clicks: 0, position: null };
  }
  return { impressions: p.impressions, clicks: p.clicks, position: p.position ?? null };
}

export function CollectionsTab({ items, site }: { items?: CollectionGroup[]; site?: string }) {
  const [source, setSource] = useState<SeoFilter>("all");
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const hasSplit = useMemo(
    () => (items ?? []).some((g) => g.pages.some((p) => Boolean(p.yandex || p.google))),
    [items],
  );

  const summary = useMemo(() => {
    let pages = 0;
    let impressions = 0;
    let clicks = 0;
    for (const g of items ?? []) {
      pages += g.pages.length;
      for (const p of g.pages) {
        const m = pageMetric(p, source);
        impressions += m.impressions;
        clicks += m.clicks;
      }
    }
    return { groups: items?.length ?? 0, pages, impressions, clicks };
  }, [items, source]);

  if (!items || items.length === 0) {
    return (
      <EmptyState
        icon={FolderKanban}
        title="Коллекции страниц пока не настроены"
        description="Здесь появится список внедрённых страниц с разделением по коллекциям и статистикой по каждой странице: показы, клики и позиции из Яндекс Вебмастера и Google Search Console."
        kind="collections"
      />
    );
  }

  const q = query.trim().toLowerCase();
  const cleanSite = site?.replace(/^https?:\/\//i, "").replace(/\/.*$/, "");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground tabular-nums">
          <span>
            Коллекций: <strong className="text-foreground">{numFmt.format(summary.groups)}</strong>
          </span>
          <span>
            Страниц: <strong className="text-foreground">{numFmt.format(summary.pages)}</strong>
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

      {items.map((group) => {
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
        const visible = isOpen ? sorted : sorted.slice(0, 25);

        return (
          <div key={key} className="rounded-xl border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold">{group.name}</h3>
                <Badge variant="outline" className="text-[11px] tabular-nums">
                  {numFmt.format(sorted.length)} стр.
                </Badge>
                {group.prefix && <span className="font-mono text-[11px] text-muted-foreground">{group.prefix}</span>}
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
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="px-4 py-2 font-normal">Страница</th>
                    <th className="px-4 py-2 text-right font-normal">Показы</th>
                    <th className="px-4 py-2 text-right font-normal">Клики</th>
                    <th className="px-4 py-2 text-right font-normal">Позиция</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((p) => {
                    const m = pageMetric(p, source);
                    const href = cleanSite ? `https://${cleanSite}${p.url}` : undefined;
                    return (
                      <tr key={p.url} className="border-b last:border-0 hover:bg-muted/30">
                        <td className="px-4 py-2.5">
                          {href ? (
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-medium hover:text-brand hover:underline"
                            >
                              <span>{p.title}</span>
                              <ExternalLink className="size-3 shrink-0 text-muted-foreground" />
                            </a>
                          ) : (
                            <div className="font-medium">{p.title}</div>
                          )}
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
            {!q && sorted.length > 25 && (
              <div className="border-t px-4 py-2.5 text-center">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setExpanded((prev) => ({ ...prev, [key]: !prev[key] }))}
                  className="text-xs text-muted-foreground hover:text-foreground"
                >
                  {isOpen ? "Свернуть до топ-25" : `Показать все ${numFmt.format(sorted.length)} страниц`}
                </Button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function NewsTab({ items, projectId }: { items?: NewsItem[]; projectId?: number }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function submitNews(e: React.FormEvent) {
    e.preventDefault();
    const cleanBody = body.trim();
    if (!cleanBody) {
      setError("Опишите событие, факты или вставьте черновик новости.");
      return;
    }
    setBusy(true);
    setError("");
    setSent(false);
    try {
      await accPost("news_submit", { project_id: projectId ?? 0, title: title.trim(), body: cleanBody });
      setTitle("");
      setBody("");
      setSent(true);
    } catch (err) {
      setError((err as Error).message || "Не удалось отправить новость. Попробуйте ещё раз.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <form onSubmit={submitNews} className="space-y-3 rounded-xl border bg-card p-5">
        <div>
          <h2 className="text-sm font-semibold">Отправить новость на публикацию</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Опишите событие, факты, цифры или вставьте черновик — мы доработаем текст в стиле вашего бренда и опубликуем на сайте.
          </p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="news-title" className="text-xs font-medium">Заголовок или тема (необязательно)</label>
          <input
            id="news-title"
            type="text"
            maxLength={200}
            placeholder="Например: открыли новый филиал или запустили акцию"
            value={title}
            disabled={busy}
            onChange={(e) => setTitle(e.target.value)}
            className="h-9 w-full rounded-md border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="news-body" className="text-xs font-medium">Текст, факты и подробности</label>
          <textarea
            id="news-body"
            rows={4}
            required
            maxLength={3500}
            placeholder="Расскажите максимально подробно: что произошло, для кого это важно, даты, цены, ссылки или комментарии…"
            value={body}
            disabled={busy}
            onChange={(e) => {
              setBody(e.target.value);
              if (error) setError("");
              if (sent) setSent(false);
            }}
            className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
          />
        </div>

        {error && (
          <p role="alert" className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
            {error}
          </p>
        )}

        {sent && (
          <p role="status" className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <Check className="size-3.5" />
            Новость получена — доработаем и опубликуем на сайте.
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <Button type="submit" size="sm" disabled={busy || !body.trim()}>
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
            Отправить на публикацию
          </Button>
          <OrderButton kind="news" label="Подключить автосбор новостей" variant="outline" />
        </div>
      </form>

      {items && items.length > 0 ? (
        <div className="rounded-xl border bg-card divide-y">
          {items.map((item, i) => {
            const st = STATUS_LABEL[item.status] ?? STATUS_LABEL.draft;
            const d = fmtDay(item.date);
            return (
              <div key={i} className="flex flex-wrap items-center gap-4 p-4">
                <div className="flex w-12 shrink-0 flex-col items-center rounded-lg border bg-background py-1.5 text-center">
                  <span className="text-sm font-semibold tabular-nums leading-none">{d.day}</span>
                  <span className="mt-0.5 text-[10px] uppercase text-muted-foreground">{d.month}</span>
                </div>
                <div className="min-w-0 flex-1">
                  {item.url ? (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-medium hover:text-brand hover:underline"
                    >
                      <span>{item.title}</span>
                      <ExternalLink className="size-3.5 shrink-0 text-muted-foreground" />
                    </a>
                  ) : (
                    <p className="text-sm font-medium">{item.title}</p>
                  )}
                  {item.channel && <p className="mt-0.5 text-xs text-muted-foreground">Канал: {item.channel}</p>}
                </div>
                <Badge variant="outline" className={cn("text-[11px]", st.cls)}>
                  {st.label}
                </Badge>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border bg-card p-6 text-center text-xs text-muted-foreground">
          Опубликованных новостей пока нет. Отправьте инфоповод через форму выше или подключите ежедневный автосбор новостей.
        </div>
      )}
    </div>
  );
}

function BlogReviewBar({ title, projectId }: { title: string; projectId: number }) {
  const [state, setState] = useState<"idle" | "comment" | "busy" | "sent">("idle");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = note.trim();
    if (!trimmed) {
      setError("Опишите, что нужно поправить.");
      return;
    }
    setState("busy");
    setError("");
    try {
      await accPost("blog_review", { title, action: "comment", note: trimmed, project_id: projectId });
      setState("sent");
    } catch (err) {
      setError((err as Error).message || "Не удалось отправить. Попробуйте ещё раз.");
      setState("comment");
    }
  }

  if (state === "sent") {
    return <p className="border-t pt-3 text-xs font-medium text-brand">Правка отправлена редактору</p>;
  }

  return (
    <div className="border-t pt-3 space-y-2">
      {state === "comment" || state === "busy" ? (
        <form onSubmit={send} className="space-y-2">
          <textarea
            rows={2}
            required
            placeholder="Опишите, что поправить в статье…"
            value={note}
            disabled={state === "busy"}
            onChange={(e) => {
              setNote(e.target.value);
              if (error) setError("");
            }}
            className="w-full rounded-md border bg-background px-2.5 py-1.5 text-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
          />
          <div className="flex items-center gap-2">
            <Button type="submit" size="sm" className="h-7 text-xs" disabled={state === "busy" || !note.trim()}>
              {state === "busy" && <Loader2 className="size-3 animate-spin" />}
              Отправить правку
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-7 text-xs"
              disabled={state === "busy"}
              onClick={() => {
                setError("");
                setState("idle");
              }}
            >
              Отмена
            </Button>
          </div>
        </form>
      ) : (
        <Button type="button" size="sm" variant="outline" className="h-7 text-xs" onClick={() => { setError(""); setState("comment"); }}>
          <MessageSquare className="size-3" />
          Внести правку
        </Button>
      )}
      {error && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}

function blogMetric(post: BlogItem, source: SeoFilter): { impressions: number; clicks: number; position: number | null } {
  if (source === "yandex") {
    return post.yandex ? { impressions: post.yandex.impressions, clicks: post.yandex.clicks, position: post.yandex.position || null } : { impressions: 0, clicks: 0, position: null };
  }
  if (source === "google") {
    return post.google ? { impressions: post.google.impressions, clicks: post.google.clicks, position: post.google.position || null } : { impressions: 0, clicks: 0, position: null };
  }
  return { impressions: post.impressions ?? 0, clicks: post.clicks ?? 0, position: post.position ?? null };
}

function ContentPostCard({
  post,
  projectId,
  isDemo,
  source,
}: {
  post: BlogItem;
  projectId: number;
  isDemo?: boolean;
  source: SeoFilter;
}) {
  const st = STATUS_LABEL[post.status] ?? STATUS_LABEL.scheduled;
  const d = fmtDay(post.date);
  const m = blogMetric(post, source);
  return (
    <div className="flex flex-col justify-between gap-3 rounded-xl border bg-card p-4">
      <div className="flex items-start gap-3">
        <div className="flex w-11 shrink-0 flex-col items-center rounded-lg border bg-background py-1.5 text-center">
          <span className="text-sm font-semibold tabular-nums leading-none">{d.day}</span>
          <span className="mt-0.5 text-[10px] uppercase text-muted-foreground">{d.month}</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="outline" className={cn("text-[11px]", st.cls)}>
                {st.label}
              </Badge>
              {post.role && (
                <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">{post.role}</span>
              )}
              {post.cluster && (
                <span className="text-[11px] text-muted-foreground">{post.cluster}</span>
              )}
            </div>
            {post.url && (
              <a href={post.url} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-brand" aria-label="Открыть статью">
                <ExternalLink className="size-3.5" />
              </a>
            )}
          </div>
          <p className="text-sm font-medium leading-snug">{post.title}</p>
        </div>
      </div>

      {post.status === "published" ? (
        <div className="space-y-2.5 border-t pt-3">
          <div className="grid grid-cols-3 gap-2 text-center text-xs tabular-nums">
            <div>
              <p className="text-[11px] text-muted-foreground">Показы</p>
              <p className="font-medium">{numFmt.format(m.impressions)}</p>
              {source === "all" && (post.yandex || post.google) && (
                <p className="text-[10px] text-muted-foreground/80">
                  {post.yandex ? `Я ${numFmt.format(post.yandex.impressions)}` : ""}
                  {post.yandex && post.google ? " · " : ""}
                  {post.google ? `G ${numFmt.format(post.google.impressions)}` : ""}
                </p>
              )}
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground">Клики</p>
              <p className="font-medium">{numFmt.format(m.clicks)}</p>
              {source === "all" && (post.yandex || post.google) && (
                <p className="text-[10px] text-muted-foreground/80">
                  {post.yandex ? `Я ${numFmt.format(post.yandex.clicks)}` : ""}
                  {post.yandex && post.google ? " · " : ""}
                  {post.google ? `G ${numFmt.format(post.google.clicks)}` : ""}
                </p>
              )}
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground">Позиция</p>
              <p className="font-medium text-brand">{m.position && m.position > 0 ? m.position.toFixed(1) : "—"}</p>
            </div>
          </div>

          {post.distributions && post.distributions.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 border-t pt-2.5">
              <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                Площадки:
              </span>
              {post.distributions.map((dist) => (
                <a
                  key={`${dist.platform}-${dist.url}`}
                  href={dist.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={dist.publishedAt ? `${dist.label} · ${dist.publishedAt}` : dist.label}
                  className="inline-flex items-center gap-1 rounded-md border bg-background px-2 py-0.5 text-[11px] font-medium text-foreground transition-colors hover:border-brand/50 hover:text-brand"
                >
                  {dist.label}
                  <ExternalLink className="size-2.5 text-muted-foreground" aria-hidden="true" />
                </a>
              ))}
            </div>
          )}
        </div>
      ) : !isDemo ? (
        <BlogReviewBar title={post.title} projectId={projectId} />
      ) : null}
    </div>
  );
}

export function BlogTab({
  items,
  fallbackPlan,
  site,
  channels,
  projectId = 0,
}: {
  items?: BlogItem[];
  fallbackPlan?: BlogItem[];
  site?: string;
  channels?: SocialChannel[];
  projectId?: number;
}) {
  const isNikalimp = site?.toLowerCase() === "nikalimp.ru";
  const hasOwn = Boolean(items && items.length > 0);
  const [showDemo, setShowDemo] = useState(false);

  const activeItems = useMemo(() => {
    if (hasOwn && items) {
      if (!isNikalimp || !fallbackPlan?.length) return items;
      const distByKey = new Map<string, BlogItem["distributions"]>();
      for (const fp of fallbackPlan) {
        if (!fp.distributions?.length) continue;
        if (fp.url) distByKey.set(fp.url.replace(/\/+$/, ""), fp.distributions);
        if (fp.slug) distByKey.set(fp.slug, fp.distributions);
      }
      if (distByKey.size === 0) return items;
      return items.map((item) => {
        if (item.distributions?.length) return item;
        const urlKey = item.url?.replace(/^https?:\/\/[^/]+/i, "").replace(/\/+$/, "");
        const slugMatch = urlKey?.match(/\/blog\/([^/]+)$/)?.[1] ?? item.slug;
        const matched = (urlKey ? distByKey.get(urlKey) : undefined) ?? (slugMatch ? distByKey.get(slugMatch) : undefined);
        return matched ? { ...item, distributions: matched } : item;
      });
    }
    if ((isNikalimp || showDemo) && fallbackPlan?.length) return fallbackPlan;
    return [];
  }, [hasOwn, items, isNikalimp, showDemo, fallbackPlan]);

  const isDemo = !hasOwn && !isNikalimp && showDemo;

  const initialMonth = useMemo(() => {
    if (!activeItems.length) return new Date().toISOString().slice(0, 7);
    const today = new Date().toISOString().slice(0, 10);
    const upcoming = activeItems.find((p) => p.date >= today);
    const target = upcoming ?? activeItems[activeItems.length - 1];
    return monthKeyFromIso(target.date);
  }, [activeItems]);

  const [view, setView] = useState<"calendar" | "list">("calendar");
  const [source, setSource] = useState<SeoFilter>("all");
  const [month, setMonth] = useState<string>(initialMonth);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const hasSplit = useMemo(
    () => activeItems.some((p) => Boolean(p.yandex || p.google)),
    [activeItems],
  );

  const blogTotals = useMemo(() => {
    let published = 0;
    let impressions = 0;
    let clicks = 0;
    for (const p of activeItems) {
      if (p.status === "published") {
        published++;
        const m = blogMetric(p, source);
        impressions += m.impressions;
        clicks += m.clicks;
      }
    }
    return { published, planned: activeItems.length - published, impressions, clicks };
  }, [activeItems, source]);

  const byDate = useMemo(() => {
    const map = new Map<string, BlogItem[]>();
    for (const item of activeItems) {
      const list = map.get(item.date);
      if (list) list.push(item);
      else map.set(item.date, [item]);
    }
    return map;
  }, [activeItems]);

  const monthItems = useMemo(
    () => activeItems.filter((p) => monthKeyFromIso(p.date) === month),
    [activeItems, month],
  );

  const cells = useMemo(() => buildCalendarDays(month), [month]);
  const todayIso = new Date().toISOString().slice(0, 10);

  const selectedPosts = useMemo(() => {
    if (selectedDate) return byDate.get(selectedDate) ?? [];
    return monthItems.slice(-4).reverse();
  }, [selectedDate, byDate, monthItems]);

  if (!activeItems.length) {
    return (
      <div className="space-y-4">
        <SocialChannelsPanel channels={channels} projectId={projectId} site={site} />
        <div className="rounded-xl border bg-card p-8 text-center">
        <span className="mx-auto mb-3 flex size-10 items-center justify-center rounded-lg border bg-background text-muted-foreground">
          <Calendar className="size-5" />
        </span>
        <h2 className="text-base font-semibold">Контент-завод пока не подключён</h2>
        <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-muted-foreground">
          Здесь появляется календарь контент-плана, отправка правок по материалам и статистика по каждой вышедшей статье.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <OrderButton kind="blog" label="Заказать настройку" />
          {fallbackPlan && fallbackPlan.length > 0 && (
            <Button type="button" variant="outline" size="sm" onClick={() => { setShowDemo(true); setMonth(monthKeyFromIso(fallbackPlan[fallbackPlan.length - 1].date)); }}>
              <Sparkles className="size-3.5 text-brand" />
              Посмотреть пример календаря
            </Button>
          )}
        </div>
      </div>
      </div>
    );
  }

  const publishedInMonth = monthItems.filter((p) => p.status === "published").length;
  const plannedInMonth = monthItems.length - publishedInMonth;

  return (
    <div className="space-y-4">
      {isDemo && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand/30 bg-brand-bg/50 px-4 py-3 text-xs">
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="border-brand/40 bg-background text-[11px] text-brand">
              <Sparkles className="mr-1 size-3" /> Пример · nikalimp.ru
            </Badge>
            <span className="text-muted-foreground">Так выглядит синхронизированный контент-план клиента.</span>
          </div>
          <div className="flex items-center gap-2">
            <OrderButton kind="blog" label="Подключить для моего сайта" />
            <Button type="button" variant="ghost" size="sm" onClick={() => setShowDemo(false)}>Скрыть</Button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border bg-muted/50 p-1">
          <button
            type="button"
            onClick={() => setView("calendar")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              view === "calendar" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Calendar className="size-3.5" />
            Календарь
          </button>
          <button
            type="button"
            onClick={() => setView("list")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              view === "list" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <LayoutList className="size-3.5" />
            Список ({activeItems.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground tabular-nums">
          <span>Вышло: <strong className="text-foreground">{blogTotals.published}</strong></span>
          <span>В плане: <strong className="text-foreground">{blogTotals.planned}</strong></span>
          <span>Показы (28 дн.): <strong className="text-foreground">{numFmt.format(blogTotals.impressions)}</strong></span>
          <span>Клики (28 дн.): <strong className="text-foreground">{numFmt.format(blogTotals.clicks)}</strong></span>
          {hasSplit && (
            <div className="inline-flex rounded-lg border bg-background p-0.5 text-xs" role="group" aria-label="Источник статистики статей">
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
                    "rounded-md px-2 py-0.5 transition-colors",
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

      {view === "calendar" ? (
        <div className="space-y-4">
          <div className="rounded-xl border bg-card p-4">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="icon" className="size-8" aria-label="Предыдущий месяц" onClick={() => { setMonth((m) => shiftMonth(m, -1)); setSelectedDate(null); }}>
                  <ChevronLeft className="size-4" />
                </Button>
                <h2 className="min-w-36 text-center text-sm font-semibold">{formatMonthTitle(month)}</h2>
                <Button type="button" variant="outline" size="icon" className="size-8" aria-label="Следующий месяц" onClick={() => { setMonth((m) => shiftMonth(m, 1)); setSelectedDate(null); }}>
                  <ChevronRight className="size-4" />
                </Button>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground tabular-nums">
                <span>Вышло: <strong className="text-foreground">{publishedInMonth}</strong></span>
                <span>В плане: <strong className="text-foreground">{plannedInMonth}</strong></span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs"
                  onClick={() => { setMonth(initialMonth); setSelectedDate(null); }}
                >
                  К актуальному
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-muted-foreground">
              {WEEKDAYS.map((day) => (
                <div key={day} className="py-1">{day}</div>
              ))}
            </div>

            <div className="mt-1 grid grid-cols-7 gap-1">
              {cells.map((cell) => {
                const posts = byDate.get(cell.iso) ?? [];
                const isSelected = selectedDate === cell.iso;
                const isToday = cell.iso === todayIso;
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedDate(isSelected ? null : cell.iso)}
                    className={cn(
                      "flex min-h-14 flex-col items-start rounded-lg border p-1.5 text-left transition-colors sm:min-h-24",
                      cell.inMonth ? "bg-background hover:bg-accent/40" : "border-transparent bg-muted/20 text-muted-foreground/50",
                      isSelected && "border-brand ring-1 ring-brand",
                      isToday && !isSelected && "border-brand/50",
                    )}
                  >
                    <span className={cn(
                      "mb-1 inline-flex size-5 items-center justify-center rounded-full text-[11px] tabular-nums",
                      isToday ? "bg-brand font-semibold text-white" : "font-medium",
                    )}>
                      {cell.day}
                    </span>

                    {posts.length > 0 && (
                      <>
                        <div className="flex flex-wrap gap-1 sm:hidden">
                          {posts.map((p, idx) => {
                            const st = STATUS_LABEL[p.status] ?? STATUS_LABEL.scheduled;
                            return <span key={idx} className={cn("size-2 rounded-full", st.dot)} title={p.title} />;
                          })}
                        </div>
                        <div className="hidden w-full space-y-1 sm:block">
                          {posts.slice(0, 2).map((p, idx) => {
                            const st = STATUS_LABEL[p.status] ?? STATUS_LABEL.scheduled;
                            return (
                              <span
                                key={idx}
                                title={p.title}
                                className={cn("block truncate rounded border px-1 py-0.5 text-[10px] leading-tight", st.cls)}
                              >
                                {p.title}
                              </span>
                            );
                          })}
                          {posts.length > 2 && (
                            <span className="block px-1 text-[10px] text-muted-foreground">+{posts.length - 2} ещё</span>
                          )}
                        </div>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-medium text-foreground">
                {selectedDate
                  ? `Материалы на ${selectedDate.split("-").reverse().join(".")}`
                  : monthItems.length > 0
                    ? `Последние материалы за ${formatMonthTitle(month).toLowerCase()}`
                    : `В этом месяце публикаций нет`}
              </span>
              {selectedDate && (
                <button type="button" onClick={() => setSelectedDate(null)} className="text-brand hover:underline">
                  Сбросить дату
                </button>
              )}
            </div>
            {selectedPosts.length > 0 ? (
              <div className="grid gap-3 md:grid-cols-2">
                {selectedPosts.map((post, i) => (
                  <ContentPostCard key={`${post.date}-${i}`} post={post} projectId={projectId} isDemo={isDemo} source={source} />
                ))}
              </div>
            ) : (
              <p className="rounded-xl border bg-card p-4 text-xs text-muted-foreground">
                На выбранную дату публикаций не запланировано.
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {[...activeItems].reverse().map((post, i) => (
            <ContentPostCard key={`${post.date}-${i}`} post={post} projectId={projectId} isDemo={isDemo} source={source} />
          ))}
        </div>
      )}
      <SocialChannelsPanel channels={channels} projectId={projectId} site={site} />
    </div>
  );
}
