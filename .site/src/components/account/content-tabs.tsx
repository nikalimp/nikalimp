"use client";

import { Calendar, ExternalLink, FolderKanban, Newspaper } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { OrderButton } from "./order-banner";
import { numFmt, type BlogItem, type CollectionGroup, type NewsItem } from "@/lib/account";
import { cn } from "@/lib/utils";

const STATUS_LABEL: Record<string, { label: string; cls: string }> = {
  published: { label: "Опубликовано", cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" },
  writing: { label: "В работе", cls: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400" },
  scheduled: { label: "Запланировано", cls: "border-brand/30 bg-brand-bg text-brand" },
  draft: { label: "Черновик", cls: "border-border bg-muted text-muted-foreground" },
};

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

export function CollectionsTab({ items }: { items?: CollectionGroup[] }) {
  if (!items || items.length === 0) {
    return (
      <EmptyState
        icon={FolderKanban}
        title="Коллекции страниц пока не настроены"
        description="Здесь появится список внедрённых страниц с разделением по коллекциям и статистикой по каждой странице: показы, клики и заявки."
        kind="collections"
      />
    );
  }

  return (
    <div className="space-y-4">
      {items.map((group) => {
        const sumImp = group.pages.reduce((s, p) => s + p.impressions, 0);
        const sumClicks = group.pages.reduce((s, p) => s + p.clicks, 0);
        const sumLeads = group.pages.reduce((s, p) => s + p.leads, 0);
        return (
          <div key={group.name} className="rounded-xl border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
              <h3 className="text-sm font-semibold">{group.name}</h3>
              <div className="flex items-center gap-4 text-xs text-muted-foreground tabular-nums">
                <span>Показы: <strong className="text-foreground">{numFmt.format(sumImp)}</strong></span>
                <span>Клики: <strong className="text-foreground">{numFmt.format(sumClicks)}</strong></span>
                <span>Заявки: <strong className="text-foreground">{numFmt.format(sumLeads)}</strong></span>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="px-4 py-2 font-normal">Страница</th>
                    <th className="px-4 py-2 text-right font-normal">Показы</th>
                    <th className="px-4 py-2 text-right font-normal">Клики</th>
                    <th className="px-4 py-2 text-right font-normal">Заявки</th>
                  </tr>
                </thead>
                <tbody>
                  {group.pages.map((p) => (
                    <tr key={p.url} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="px-4 py-2.5">
                        <div className="font-medium">{p.title}</div>
                        <div className="font-mono text-[11px] text-muted-foreground">{p.url}</div>
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">{numFmt.format(p.impressions)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{numFmt.format(p.clicks)}</td>
                      <td className="px-4 py-2.5 text-right font-medium tabular-nums text-brand">{numFmt.format(p.leads)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function NewsTab({ items }: { items?: NewsItem[] }) {
  if (!items || items.length === 0) {
    return (
      <EmptyState
        icon={Newspaper}
        title="Контент-план новостей пока пуст"
        description="Здесь будут отображаться запланированные и опубликованные новости сайта и каналов со статусами."
        kind="news"
      />
    );
  }

  return (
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
              <p className="text-sm font-medium">{item.title}</p>
              {item.channel && <p className="mt-0.5 text-xs text-muted-foreground">Канал: {item.channel}</p>}
            </div>
            <Badge variant="outline" className={cn("text-[11px]", st.cls)}>
              {st.label}
            </Badge>
          </div>
        );
      })}
    </div>
  );
}

export function BlogTab({ items }: { items?: BlogItem[] }) {
  if (!items || items.length === 0) {
    return (
      <EmptyState
        icon={Calendar}
        title="Контент-план блога пока пуст"
        description="Здесь отображается календарь публикаций, статусы статей и их эффективность по показам, кликам и заявкам."
        kind="blog"
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Calendar className="size-3.5" />
        Календарь публикаций и эффективность
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {items.map((post, i) => {
          const st = STATUS_LABEL[post.status] ?? STATUS_LABEL.scheduled;
          const d = fmtDay(post.date);
          return (
            <div key={i} className="flex flex-col justify-between gap-3 rounded-xl border bg-card p-4">
              <div className="flex items-start gap-3">
                <div className="flex w-11 shrink-0 flex-col items-center rounded-lg border bg-background py-1.5 text-center">
                  <span className="text-sm font-semibold tabular-nums leading-none">{d.day}</span>
                  <span className="mt-0.5 text-[10px] uppercase text-muted-foreground">{d.month}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <Badge variant="outline" className={cn("text-[11px]", st.cls)}>
                      {st.label}
                    </Badge>
                    {post.url && (
                      <a href={post.url} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-brand" aria-label="Открыть статью">
                        <ExternalLink className="size-3.5" />
                      </a>
                    )}
                  </div>
                  <p className="text-sm font-medium leading-snug">{post.title}</p>
                </div>
              </div>

              {post.status === "published" && (
                <div className="grid grid-cols-3 gap-2 border-t pt-3 text-center text-xs tabular-nums">
                  <div>
                    <p className="text-[11px] text-muted-foreground">Показы</p>
                    <p className="font-medium">{numFmt.format(post.impressions ?? 0)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Клики</p>
                    <p className="font-medium">{numFmt.format(post.clicks ?? 0)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Заявки</p>
                    <p className="font-medium text-brand">{numFmt.format(post.leads ?? 0)}</p>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
