"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, ExternalLink, Loader2, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { accGet, accPost, type AccountProject, type ProjectCompetitor } from "@/lib/account";
import { cn } from "@/lib/utils";
import { OrderButton } from "./order-banner";

type CompetitorKind = NonNullable<ProjectCompetitor["kind"]>;

const KIND_META: Record<CompetitorKind, { label: string; cls: string }> = {
  direct: { label: "Прямой", cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" },
  indirect: { label: "Косвенный", cls: "border-border bg-muted text-muted-foreground" },
  serp: { label: "Из поиска", cls: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400" },
  ai: { label: "Из ответов ИИ", cls: "border-brand/30 bg-brand-bg text-brand" },
};

const SOURCE_LABEL: Record<string, string> = {
  manual: "Паспорт",
  client: "Кабинет",
  audit: "Аудит",
};

function normDomain(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/.*$/, "")
    .replace(/\.$/, "");
}

function mergeCompetitors(passportItems: ProjectCompetitor[], clientItems: ProjectCompetitor[]): ProjectCompetitor[] {
  const map = new Map<string, ProjectCompetitor>();
  for (const item of passportItems) {
    const dom = normDomain(item.domain);
    if (dom) map.set(dom, { ...item, domain: dom, kind: item.kind ?? "direct", source: item.source ?? "manual" });
  }
  for (const item of clientItems) {
    const dom = normDomain(item.domain);
    if (!dom) continue;
    const prev = map.get(dom);
    map.set(dom, {
      domain: dom,
      name: item.name || prev?.name || "",
      kind: item.kind ?? prev?.kind ?? "direct",
      note: item.note || prev?.note || "",
      source: item.source ?? prev?.source ?? "client",
      addedAt: item.addedAt || prev?.addedAt || "",
    });
  }
  return [...map.values()];
}

export function CompetitorsTab({
  project,
  passportCompetitors,
}: {
  project: AccountProject | null;
  passportCompetitors?: ProjectCompetitor[];
}) {
  const [items, setItems] = useState<ProjectCompetitor[]>(passportCompetitors ?? []);
  const [loaded, setLoaded] = useState(false);
  const [filter, setFilter] = useState<"all" | CompetitorKind>("all");
  const [domain, setDomain] = useState("");
  const [name, setName] = useState("");
  const [kind, setKind] = useState<CompetitorKind>("direct");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!project?.id) {
      setItems(passportCompetitors ?? []);
      setLoaded(true);
      return;
    }
    let current = true;
    accGet<{ competitors?: ProjectCompetitor[] }>("market_data", { project_id: project.id })
      .then((res) => {
        if (!current) return;
        setItems(mergeCompetitors(passportCompetitors ?? [], res.competitors ?? []));
        setLoaded(true);
      })
      .catch(() => {
        if (!current) return;
        setItems(passportCompetitors ?? []);
        setLoaded(true);
      });
    return () => {
      current = false;
    };
  }, [project?.id, passportCompetitors]);

  const counts = useMemo(() => {
    const acc = { all: items.length, direct: 0, indirect: 0, serp: 0, ai: 0 };
    for (const item of items) {
      const k = item.kind ?? "direct";
      acc[k] += 1;
    }
    return acc;
  }, [items]);

  const visible = useMemo(
    () => (filter === "all" ? items : items.filter((item) => (item.kind ?? "direct") === filter)),
    [items, filter],
  );

  async function persist(next: ProjectCompetitor[]) {
    if (!project?.id) return;
    setBusy(true);
    setError("");
    setSavedNotice(false);
    try {
      const res = await accPost<{ competitors: ProjectCompetitor[] }>("competitors_save", {
        project_id: project.id,
        competitors: next,
      });
      setItems(res.competitors);
      setSavedNotice(true);
    } catch (err) {
      setError((err as Error).message || "Не удалось сохранить список конкурентов.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const dom = normDomain(domain);
    if (!dom || !dom.includes(".")) {
      setError("Укажите корректный домен, например competitor.ru.");
      return;
    }
    if (project?.host && dom === normDomain(project.host)) {
      setError("Это ваш собственный домен. Укажите сайт конкурента.");
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const next = mergeCompetitors(items, [
      {
        domain: dom,
        name: name.trim(),
        kind,
        note: note.trim(),
        source: "client",
        addedAt: today,
      },
    ]);
    await persist(next);
    setDomain("");
    setName("");
    setNote("");
  }

  async function handleRemove(targetDomain: string) {
    const next = items.filter((item) => item.domain !== targetDomain);
    await persist(next);
  }

  return (
    <div className="space-y-5">
      <form onSubmit={handleAdd} className="space-y-3 rounded-xl border bg-card p-5">
        <div>
          <h2 className="text-sm font-semibold">Добавить конкурента</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Укажите сайты, с которыми вы сравниваете себя в поиске и ответах нейросетей. Список автоматически синхронизируется с паспортом проекта.
          </p>
        </div>

        <div className="grid gap-2 sm:grid-cols-12">
          <input
            type="text"
            required
            placeholder="Домен, например competitor.ru"
            value={domain}
            disabled={busy}
            onChange={(e) => {
              setDomain(e.target.value);
              if (error) setError("");
              if (savedNotice) setSavedNotice(false);
            }}
            className="h-9 rounded-md border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40 sm:col-span-4"
          />
          <input
            type="text"
            placeholder="Название бренда (необязательно)"
            value={name}
            disabled={busy}
            onChange={(e) => setName(e.target.value)}
            className="h-9 rounded-md border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40 sm:col-span-3"
          />
          <select
            aria-label="Тип конкурента"
            value={kind}
            disabled={busy}
            onChange={(e) => setKind(e.currentTarget.value as CompetitorKind)}
            className="h-9 rounded-md border bg-background px-2.5 text-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40 sm:col-span-3"
          >
            <option value="direct">Прямой конкурент</option>
            <option value="indirect">Косвенный</option>
            <option value="serp">Конкурент в поиске</option>
            <option value="ai">Цитируется в ИИ</option>
          </select>
          <Button type="submit" size="sm" className="h-9 sm:col-span-2" disabled={busy || !domain.trim()}>
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
            Добавить
          </Button>
        </div>

        <input
          type="text"
          maxLength={300}
          placeholder="Заметка: чем силён конкурент или что отслеживать (необязательно)"
          value={note}
          disabled={busy}
          onChange={(e) => setNote(e.target.value)}
          className="h-9 w-full rounded-md border bg-background px-3 text-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
        />

        {error && (
          <p role="alert" className="text-xs text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
        {savedNotice && (
          <p role="status" className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <Check className="size-3.5" />
            Список конкурентов сохранён.
          </p>
        )}
      </form>

      <div className="grid gap-3 sm:grid-cols-5">
        {(
          [
            ["all", "Все", counts.all],
            ["direct", "Прямые", counts.direct],
            ["serp", "Из поиска", counts.serp],
            ["ai", "Из ИИ", counts.ai],
            ["indirect", "Косвенные", counts.indirect],
          ] as const
        ).map(([key, label, value]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={cn(
              "rounded-xl border bg-card p-3.5 text-left transition-colors hover:bg-accent/40",
              filter === key && "border-brand ring-1 ring-brand/40",
            )}
          >
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
          </button>
        ))}
      </div>

      <div className="rounded-xl border bg-card">
        <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
          <h2 className="text-sm font-semibold">Конкуренты проекта {project?.host || ""}</h2>
          <span className="text-xs text-muted-foreground">{items.length} из 50</span>
        </div>

        {!loaded ? (
          <div className="flex items-center justify-center gap-2 px-4 py-8 text-xs text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" />
            Загружаем список конкурентов…
          </div>
        ) : visible.length > 0 ? (
          <div className="divide-y">
            {visible.map((c) => {
              const meta = KIND_META[c.kind ?? "direct"];
              return (
                <div key={c.domain} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3.5 hover:bg-muted/30">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={`https://${c.domain}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-sm font-medium text-foreground hover:text-brand"
                      >
                        {c.name || c.domain}
                        <ExternalLink className="size-3 text-muted-foreground" />
                      </a>
                      {c.name && <span className="text-xs text-muted-foreground">{c.domain}</span>}
                      <Badge variant="outline" className={cn("text-[11px]", meta.cls)}>
                        {meta.label}
                      </Badge>
                      {c.source && (
                        <span className="text-[11px] text-muted-foreground">{SOURCE_LABEL[c.source] ?? c.source}</span>
                      )}
                    </div>
                    {c.note && <p className="text-xs text-muted-foreground">{c.note}</p>}
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => handleRemove(c.domain)}
                    aria-label={`Удалить конкурента ${c.domain}`}
                    className="h-8 px-2 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="px-4 py-8 text-center text-xs text-muted-foreground">
            {items.length === 0
              ? "Список пока пуст. Добавьте 3⁠–⁠5 главных конкурентов — они попадут в ежемесячный аудит и GEO-замер."
              : "По выбранному типу конкурентов нет."}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
        <p className="text-xs text-muted-foreground">
          Хотите разобрать структуру, трафик и видимость конкурентов в нейросетях?
        </p>
        <OrderButton kind="geo" label="Заказать разбор конкурентов" />
      </div>
    </div>
  );
}
