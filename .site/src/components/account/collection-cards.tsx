"use client";

import { Button } from "@/components/ui/button";
import type { CollectionGroup } from "@/lib/account";
import { useAccountCart } from "./account-cart";
import catalog from "../../../public/collection-catalog.json";

type Collection = { title: string; description: string; example?: string; tags: string[] };
const collections = Object.entries(catalog) as [string, Collection][];

function formatDate(iso: string) {
  return iso.slice(2, 10).split("-").reverse().join("/");
}

export function CollectionCards({
  category,
  syncedCollections,
}: {
  category?: string | null;
  syncedCollections?: CollectionGroup[];
}) {
  const state = useAccountCart();
  if (!state?.projectId) return <p className="text-sm text-muted-foreground">Добавьте проект, чтобы посмотреть рекомендации и выбрать коллекции.</p>;
  const cart = state;

  const active = cart.items.filter((item) => item.projectId === cart.projectId);
  const syncedByType = new Map<string, number>();
  for (const g of syncedCollections ?? []) {
    const key = g.type || g.id;
    if (key) syncedByType.set(key, (syncedByType.get(key) ?? 0) + g.pages.length);
  }
  const isCompleted = (id: string) => syncedByType.has(id) || active.some((item) => item.item === id && item.ready);
  const completed = collections.filter(([id]) => isCompleted(id));
  const available = collections.filter(([id]) => !completed.some(([completedId]) => id === completedId));
  const recommendations = available.filter(([id, info]) =>
    info.tags.includes("*") || (category && info.tags.includes(category)) || active.some((item) => item.item === id && item.phase)
  );
  const other = available.filter(([id]) => !recommendations.some(([matchedId]) => matchedId === id));

  function cards(list: [string, Collection][]) {
    return (
      <ul className="grid gap-3 lg:grid-cols-2">
        {list.map(([id, info]) => {
          const row = active.find((item) => item.item === id);
          const syncedCount = syncedByType.get(id) ?? 0;
          const ready = syncedCount > 0 || Boolean(row?.ready);
          const canOrder = row?.phase !== "working" && row?.phase !== "selected";
          const label = row?.phase === "selected"
            ? row.operation === "update" ? "Обновление выбрано" : "Добавление заказано"
            : row?.phase === "working"
              ? row.operation === "update" ? "Обновление в процессе" : "Добавление в процессе"
              : ready ? "Обновить" : "Добавить";
          return (
            <li key={id} className="flex flex-col gap-3 rounded-xl border bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <label className="flex items-start gap-2 font-medium">
                  <input type="checkbox" aria-label={`${info.title} уже готово`} className="mt-1 size-4 shrink-0 accent-[var(--brand)]"
                    checked={ready} disabled={!cart?.loaded || cart.busy || row?.phase === "working" || syncedCount > 0}
                    onChange={(event) => void cart.change(id, event.currentTarget.checked ? "ready" : "unready")} />
                  {info.title}
                </label>
                {syncedCount > 0 && (
                  <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {syncedCount} стр.
                  </span>
                )}
              </div>
              <p className="text-sm text-muted-foreground">{info.description}</p>
              {row?.phase === "finished" && row.finishedAt && (
                <p className="text-sm font-medium text-brand">{row.operation === "update" ? "Обновлено" : "Добавлено"} {formatDate(row.finishedAt)}</p>
              )}
              <div className="mt-auto flex flex-wrap items-center gap-3">
                <Button size="sm" variant="outline" disabled={!cart.loaded || cart.busy || !canOrder} onClick={() => void cart.change(id, "choose")}>{label}</Button>
                {info.example && <a className="text-sm text-brand underline underline-offset-4" href={info.example}>Пример</a>}
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div className="space-y-6">
      <section aria-label="Рекомендации">
        <h2 className="mb-3 text-lg font-semibold">Рекомендации</h2>
        {!category && <p className="mb-3 text-sm text-muted-foreground">Укажите категорию бизнеса в настройках профиля, чтобы получить больше рекомендаций.</p>}
        {recommendations.length ? cards(recommendations) : <p className="text-sm text-muted-foreground">Все рекомендации по вашей категории уже в разделе «Готово».</p>}
        {other.length > 0 && (
          <details className="mt-4">
            <summary className="cursor-pointer text-sm font-medium text-brand">Другие коллекции</summary>
            <div className="mt-3">{cards(other)}</div>
          </details>
        )}
      </section>
      <section aria-label="Готово">
        <h2 className="mb-3 text-lg font-semibold">Готово</h2>
        {completed.length ? cards(completed) : <p className="text-sm text-muted-foreground">Отметьте коллекции, которые уже есть в проекте.</p>}
      </section>
    </div>
  );
}
