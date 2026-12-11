"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Check, ChevronDown, Globe, Plus, Settings, Trash2 } from "lucide-react";
import { accPost, type AccountProject } from "@/lib/account";
import { cn } from "@/lib/utils";
import { ProjectFavicon } from "./project-favicon";
import { ProjectForm } from "./project-form";

export function ProjectSwitcher({
  projects,
  activeId,
  limit = 2,
  suggestedUrl,
  onSelect,
  onProjectsChange,
  onOpenSettings,
  onOpenBrief,
}: {
  projects: AccountProject[];
  activeId: number | null;
  limit?: number;
  suggestedUrl?: string;
  onSelect: (id: number) => void;
  onProjectsChange: (list: AccountProject[], selectId?: number) => void;
  onOpenSettings: () => void;
  onOpenBrief: (trigger: HTMLButtonElement | null) => void;
}) {
  const unlimited = limit === 0;
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const active = projects.find((p) => p.id === activeId) ?? projects[0] ?? null;

  useEffect(() => {
    if (!open) return;
    const close = () => {
      setOpen(false);
      setAdding(false);
      setConfirmDeleteId(null);
      setError("");
    };
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function removeProject(id: number) {
    setBusy(true);
    setError("");
    try {
      const res = await accPost<{ ok: boolean; projects: AccountProject[] }>("project_delete", { id });
      setConfirmDeleteId(null);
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
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        onClick={() => {
          setOpen((v) => !v);
          setConfirmDeleteId(null);
        }}
        className="flex h-10 w-full items-center justify-between gap-2 rounded-lg border bg-background px-2.5 text-left text-xs font-medium transition-colors hover:bg-accent"
      >
        <span className="flex min-w-0 items-center gap-2">
          {active ? (
            <ProjectFavicon host={active.host} className="size-4" />
          ) : (
            <Globe className="size-4 shrink-0 text-muted-foreground" />
          )}
          <span className="truncate">{active ? active.name || active.host : "Добавить сайт"}</span>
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
                const confirming = confirmDeleteId === p.id;
                return (
                  <div
                    key={p.id}
                    className={cn(
                      "group flex items-center justify-between gap-1 rounded-lg px-1.5 py-1 text-xs transition-colors",
                      isSelected ? "bg-accent font-medium text-foreground" : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                    )}
                  >
                    {confirming ? (
                      <div className="flex w-full items-center justify-between gap-1.5 px-1 py-0.5">
                        <span className="truncate text-[11px] font-medium text-red-600 dark:text-red-400">Удалить {p.host}?</span>
                        <span className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void removeProject(p.id)}
                            className="rounded bg-red-600 px-1.5 py-0.5 text-[11px] font-medium text-white hover:bg-red-700 disabled:opacity-50"
                          >
                            Да
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded border px-1.5 py-0.5 text-[11px] text-foreground hover:bg-accent"
                          >
                            Нет
                          </button>
                        </span>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            onSelect(p.id);
                            setOpen(false);
                          }}
                          className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-1 text-left"
                        >
                          <ProjectFavicon host={p.host} className="size-4" />
                          <span className="truncate" title={p.host}>{p.name || p.host}</span>
                        </button>
                        <span className="flex shrink-0 items-center gap-1 pr-0.5">
                          {isSelected && <Check className="size-3.5 text-brand" aria-hidden="true" />}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setConfirmDeleteId(p.id)}
                            aria-label={`Удалить ${p.host}`}
                            className="rounded p-1 text-muted-foreground opacity-70 transition-opacity hover:text-red-600 focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                          >
                            <Trash2 className="size-3" />
                          </button>
                        </span>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {error && <p role="alert" className="mt-2 px-1 text-xs text-red-600 dark:text-red-400">{error}</p>}

          <div className="mt-2 space-y-1 border-t pt-2">
            {!unlimited && projects.length >= limit ? (
              <p className="px-2 py-1 text-[11px] text-muted-foreground">
                Лимит проектов ({limit}) исчерпан. Удалите один или напишите в Telegram для расширения.
              </p>
            ) : adding ? (
              <div className="p-1">
                <ProjectForm
                  suggestedUrl={suggestedUrl}
                  onAdded={(list, id) => {
                    setAdding(false);
                    setOpen(false);
                    onProjectsChange(list, id);
                  }}
                  onCancel={() => setAdding(false)}
                />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-brand transition-colors hover:bg-brand-bg/60"
              >
                <Plus className="size-3.5" />
                {unlimited ? `Добавить проект (${projects.length} · ∞)` : `Добавить проект (${projects.length}/${limit})`}
              </button>
            )}

            {projects.length > 0 && !adding && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenSettings();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <Settings className="size-3.5" />
                Настройки проектов
              </button>
            )}
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => {
                setOpen(false);
                setAdding(false);
                setConfirmDeleteId(null);
                setError("");
                onOpenBrief(triggerRef.current);
              }}
              className="flex min-h-9 w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-brand transition-colors hover:bg-brand-bg/60 focus-visible:outline-2 focus-visible:outline-ring"
            >
              <ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
              Заказать разработку сайта
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
