"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Globe, Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { accPost, type AccountProject } from "@/lib/account";
import { cn } from "@/lib/utils";
import { BusinessCategorySelect } from "./business-category-select";

export function ProjectSwitcher({
  projects,
  categories,
  activeId,
  limit = 2,
  suggestedUrl,
  onSelect,
  onProjectsChange,
  onCategoryChange,
}: {
  projects: AccountProject[];
  categories: Record<string, string>;
  activeId: number | null;
  limit?: number;
  suggestedUrl?: string;
  onSelect: (id: number) => void;
  onProjectsChange: (list: AccountProject[], selectId?: number) => void;
  onCategoryChange: (id: number, category: string | null) => void;
}) {
  const unlimited = limit === 0;
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [url, setUrl] = useState("");
  const [category, setCategory] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  const active = projects.find((p) => p.id === activeId) ?? projects[0] ?? null;

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
        setAdding(false);
        setError("");
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  async function addProject(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return;
    setBusy(true);
    setError("");
    try {
      const res = await accPost<{ ok: boolean; id: number; projects: AccountProject[] }>("project_add", { url: url.trim(), category });
      setUrl("");
      setCategory("");
      setAdding(false);
      setOpen(false);
      onProjectsChange(res.projects, res.id);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function changeCategory(id: number, selected: string) {
    setBusy(true);
    setError("");
    try {
      const res = await accPost<{ category: string | null }>("project_category", { id, category: selected });
      onCategoryChange(id, res.category);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function removeProject(id: number, e: React.MouseEvent) {
    e.stopPropagation();
    setBusy(true);
    try {
      const res = await accPost<{ ok: boolean; projects: AccountProject[] }>("project_delete", { id });
      onProjectsChange(res.projects, res.projects[0]?.id);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div ref={ref} className="relative w-full">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex h-10 w-full items-center justify-between gap-2 rounded-lg border bg-background px-2.5 text-left text-xs font-medium transition-colors hover:bg-accent"
      >
        <span className="flex min-w-0 items-center gap-2">
          {active ? (
            <img
              src={`https://favicon.yandex.net/favicon/${active.host}`}
              alt=""
              width={16}
              height={16}
              className="size-4 shrink-0 rounded-xs"
            />
          ) : (
            <Globe className="size-4 shrink-0 text-muted-foreground" />
          )}
          <span className="truncate">{active ? active.host : "Добавить сайт"}</span>
        </span>
        <ChevronDown className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="absolute left-0 top-full z-50 mt-1.5 w-64 rounded-xl border bg-background p-2 shadow-xl">
          <div className="max-h-56 space-y-1 overflow-y-auto">
            {projects.length === 0 ? (
              <p className="px-2.5 py-2 text-xs text-muted-foreground">Проекты ещё не добавлены</p>
            ) : (
              projects.map((p) => {
                const isSelected = active?.id === p.id;
                return (
                  <div
                    key={p.id}
                    onClick={() => {
                      onSelect(p.id);
                      setOpen(false);
                    }}
                    className={cn(
                      "group flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs transition-colors",
                      isSelected ? "bg-accent font-medium text-foreground" : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <img
                        src={`https://favicon.yandex.net/favicon/${p.host}`}
                        alt=""
                        width={16}
                        height={16}
                        className="size-4 shrink-0 rounded-xs"
                      />
                      <span className="truncate">{p.host}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1">
                      {isSelected && <Check className="size-3.5 text-brand" />}
                      <button
                        type="button"
                        onClick={(e) => removeProject(p.id, e)}
                        aria-label={`Удалить ${p.host}`}
                        className="rounded p-0.5 text-muted-foreground opacity-0 transition-opacity hover:text-red-600 group-hover:opacity-100"
                      >
                        <Trash2 className="size-3" />
                      </button>
                    </span>
                  </div>
                );
              })
            )}
          </div>

          {active && !adding && (
            <div className="mt-2 border-t px-1 pt-2">
              <BusinessCategorySelect
                categories={categories}
                value={active.category ?? ""}
                disabled={busy}
                onChange={(event) => void changeCategory(active.id, event.currentTarget.value)}
              />
              {error && <p role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}
            </div>
          )}
          <div className="mt-2 border-t pt-2">
            {!unlimited && projects.length >= limit ? (
              <p className="px-2 py-1 text-[11px] text-muted-foreground">
                Лимит проектов ({limit}) исчерпан. Удалите один или напишите в Telegram для расширения.
              </p>
            ) : adding ? (
              <form onSubmit={addProject} className="space-y-2 p-1">
                <input
                  type="text"
                  placeholder="example.ru"
                  value={url}
                  onChange={(e) => {
                    setUrl(e.target.value);
                    if (error) setError("");
                  }}
                  autoFocus
                  className="h-8 w-full rounded-md border bg-background px-2.5 text-xs outline-none focus-visible:border-ring"
                />
                <BusinessCategorySelect categories={categories} value={category} onChange={(event) => setCategory(event.currentTarget.value)} />
                {error && <p className="text-[11px] text-red-600 dark:text-red-400">{error}</p>}
                <div className="flex gap-1.5">
                  <Button type="submit" size="sm" className="h-7 flex-1 text-xs" disabled={busy}>
                    {busy ? <Loader2 className="size-3 animate-spin" /> : "Добавить"}
                  </Button>
                  <Button type="button" size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setAdding(false)}>
                    Отмена
                  </Button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setUrl((value) => value || suggestedUrl || "");
                  setAdding(true);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-brand transition-colors hover:bg-brand-bg/60"
              >
                <Plus className="size-3.5" />
                {unlimited ? `Добавить проект (${projects.length} · ∞)` : `Добавить проект (${projects.length}/${limit})`}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
