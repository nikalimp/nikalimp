"use client";

// Доска сделок: колонки этапов. Перенос — перетаскиванием или списком «Этап» (клавиатура, телефон).
// Перенос в этап «closed» спрашивает итог. Горячие клавиши: N — новая сделка, / — поиск.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import {
  daysOnStage,
  formatDays,
  formatRub,
  groupBoard,
  moveDeal,
  OUTCOME_LABELS,
  studioGet,
  studioPost,
  type Deal,
  type StaffMember,
  type Stage,
  StudioApiError,
} from "@/lib/studio";
import { cn } from "@/lib/utils";
import { DealForm } from "./studio-forms";
import { Empty, ErrorState, INPUT, Loading, Modal } from "./studio-shared";

type Board = { stages: Stage[]; deals: Deal[]; staff: StaffMember[] };
type PendingMove = { deal: Deal; stage: Stage; position: number };

export function StudioBoard({ q, onSearch, onOpenDeal }: { q: string; onSearch: (q: string) => void; onOpenDeal: (id: number) => void }) {
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [creating, setCreating] = useState(false);
  const [pending, setPending] = useState<PendingMove | null>(null);
  const [mobileStage, setMobileStage] = useState<number | null>(null);
  const [dragId, setDragId] = useState<number | null>(null);
  const [search, setSearch] = useState(q);
  const searchRef = useRef<HTMLInputElement>(null);

  const load = useCallback(() => {
    setError(null);
    studioGet<Board>("board", { q })
      .then(setBoard)
      .catch(setError);
  }, [q]);
  useEffect(load, [load]);

  useEffect(() => {
    const t = setTimeout(() => {
      if (search !== q) onSearch(search);
    }, 300);
    return () => clearTimeout(t);
  }, [search, q, onSearch]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select, [contenteditable], [role=dialog]") || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "n" || e.key === "N" || e.key === "т" || e.key === "Т") {
        e.preventDefault();
        setCreating(true);
      } else if (e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const columns = useMemo(() => (board ? groupBoard(board.stages, board.deals) : new Map<number, Deal[]>()), [board]);
  const staffName = useMemo(() => new Map(board?.staff.map((s) => [s.id, s.name]) ?? []), [board]);

  async function move(deal: Deal, stage: Stage, position: number, outcome?: "won" | "lost") {
    if (!board) return;
    if (stage.kind === "closed" && !outcome) {
      setPending({ deal, stage, position });
      return;
    }
    const before = board;
    setBoard({ ...board, deals: moveDeal(board.deals, deal.id, stage.id, position) });
    try {
      const r = await studioPost<{ deal: Deal }>("deal_move", { id: deal.id, stage_id: stage.id, position, outcome, updated_at: deal.updated_at });
      setBoard((b) => (b ? { ...b, deals: b.deals.map((d) => (d.id === r.deal.id ? r.deal : d)) } : b));
      if (stage.kind === "closed") toast({ title: `Сделка закрыта: ${OUTCOME_LABELS[outcome ?? ""]}` });
      load();
    } catch (err) {
      setBoard(before);
      toast({ title: "Сделка не перенесена", description: err instanceof Error ? err.message : "", tone: "error" });
      if (err instanceof StudioApiError && err.status === 409) load();
    }
  }

  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!board) return <Loading />;

  const activeMobile = mobileStage ?? board.stages[0]?.id;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            aria-label="Поиск по сделкам и клиентам"
            className={`${INPUT} pl-8`}
            placeholder="Поиск — клавиша /"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Button type="button" onClick={() => setCreating(true)} aria-keyshortcuts="N">
          <Plus aria-hidden="true" /> Новая сделка
        </Button>
      </div>

      {/* Телефон: вкладки этапов, одна колонка на экран */}
      <div className="flex gap-1 overflow-x-auto pb-1 md:hidden" role="tablist" aria-label="Этапы">
        {board.stages.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={s.id === activeMobile}
            onClick={() => setMobileStage(s.id)}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1 text-xs",
              s.id === activeMobile ? "border-brand bg-brand-bg font-medium" : "text-muted-foreground",
            )}
          >
            {s.title} <span className="tabular-nums">{columns.get(s.id)?.length ?? 0}</span>
          </button>
        ))}
      </div>

      {board.deals.length === 0 && !q ? (
        <Empty>Сделок пока нет. Нажмите «Новая сделка» или клавишу N.</Empty>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-4">
          {board.stages.map((stage) => {
            const list = columns.get(stage.id) ?? [];
            const sum = list.reduce((acc, d) => acc + (d.amount ?? 0), 0);
            return (
              <section
                key={stage.id}
                aria-label={stage.title}
                className={cn("w-full shrink-0 rounded-xl border bg-muted/30 p-2 md:block md:w-64", stage.id === activeMobile ? "block" : "hidden")}
                onDragOver={(e) => {
                  if (dragId !== null) e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const d = board.deals.find((x) => x.id === dragId);
                  setDragId(null);
                  if (d) move(d, stage, list.filter((x) => x.id !== d.id).length);
                }}
              >
                <header className="mb-2 flex items-baseline justify-between gap-2 px-1">
                  <h3 className="truncate text-sm font-semibold">{stage.title}</h3>
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {list.length} · {formatRub(sum)}
                  </span>
                </header>
                <ul className="space-y-2">
                  {list.map((deal, index) => (
                    <li
                      key={deal.id}
                      draggable
                      onDragStart={() => setDragId(deal.id)}
                      onDragEnd={() => setDragId(null)}
                      onDragOver={(e) => {
                        if (dragId !== null && dragId !== deal.id) e.preventDefault();
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        const d = board.deals.find((x) => x.id === dragId);
                        setDragId(null);
                        if (d && d.id !== deal.id) move(d, stage, index);
                      }}
                      className={cn("rounded-lg border bg-card p-3 text-sm shadow-xs", dragId === deal.id && "opacity-50")}
                    >
                      <button type="button" onClick={() => onOpenDeal(deal.id)} className="block w-full text-left">
                        <span className="line-clamp-2 font-medium hover:underline">{deal.title}</span>
                        <span className="mt-0.5 block truncate text-xs text-muted-foreground" title={deal.client_name ?? undefined}>{deal.client_name}</span>
                      </button>
                      <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                        <span className="tabular-nums">{formatRub(deal.amount)}</span>
                        <span className="text-muted-foreground">
                          {deal.outcome ? OUTCOME_LABELS[deal.outcome] : formatDays(daysOnStage(deal.stage_at))}
                        </span>
                      </div>
                      {deal.owner_id && <p className="mt-1 truncate text-xs text-muted-foreground">{staffName.get(deal.owner_id)}</p>}
                      <label className="mt-2 block">
                        <span className="sr-only">Этап сделки «{deal.title}»</span>
                        <select
                          className="h-7 w-full rounded-md border bg-background px-2 text-xs"
                          value={stage.id}
                          onChange={(e) => {
                            const target = board.stages.find((s) => s.id === Number(e.target.value));
                            if (target) move(deal, target, (columns.get(target.id) ?? []).length);
                          }}
                        >
                          {board.stages.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.title}
                            </option>
                          ))}
                        </select>
                      </label>
                    </li>
                  ))}
                  {list.length === 0 && <li className="px-1 py-4 text-center text-xs text-muted-foreground">Пусто</li>}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      <Modal open={creating} onOpenChange={setCreating} title="Новая сделка" wide>
        <DealForm
          stages={board.stages}
          staff={board.staff}
          initialStageId={activeMobile && board.stages.find((s) => s.id === activeMobile)?.kind === "open" ? activeMobile : undefined}
          onSaved={() => {
            setCreating(false);
            load();
          }}
          onCancel={() => setCreating(false)}
        />
      </Modal>

      <Modal open={pending !== null} onOpenChange={(v) => !v && setPending(null)} title="Итог сделки">
        {pending && (
          <div className="space-y-4 text-sm">
            <p className="text-muted-foreground">
              Сделка «{pending.deal.title}» уходит на этап «{pending.stage.title}». Чем она закончилась?
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                onClick={() => {
                  const p = pending;
                  setPending(null);
                  move(p.deal, p.stage, p.position, "won");
                }}
              >
                Выиграна
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  const p = pending;
                  setPending(null);
                  move(p.deal, p.stage, p.position, "lost");
                }}
              >
                Проиграна
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
