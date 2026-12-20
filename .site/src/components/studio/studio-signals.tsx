"use client";

// Сигналы Студии: разбор обращений из Telegram-чатов и веб-источников с механикой свайпов и переводом в сделку.
import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { Briefcase, CircleX, ExternalLink, Layers, List, RotateCcw, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import {
  formatDateTime,
  studioGet,
  studioPost,
  type Deal,
  type StudioSignal,
  type StudioSignalStatus,
} from "@/lib/studio";
import { cn } from "@/lib/utils";
import { ErrorState, Loading } from "./studio-shared";

type SignalsPayload = {
  signals: StudioSignal[];
  sync_at: string | null;
};

type Dir = "left" | "right";
const SWIPE_THRESHOLD = 110;

const STATUS_TABS: { key: StudioSignalStatus; label: string }[] = [
  { key: "new", label: "Разбор" },
  { key: "accepted", label: "Избранное" },
  { key: "rejected", label: "Скрытые" },
];

export function StudioSignals({ onOpenDeal }: { onOpenDeal: (dealId: number) => void }) {
  const [data, setData] = useState<SignalsPayload | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [status, setStatus] = useState<StudioSignalStatus>("new");
  const [mode, setMode] = useState<"swipe" | "list">("swipe");
  const [source, setSource] = useState("");
  const [group, setGroup] = useState("");
  const [history, setHistory] = useState<number[]>([]);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(() => {
    setError(null);
    studioGet<SignalsPayload>("signals").then(setData).catch(setError);
  }, []);

  useEffect(load, [load]);

  const signals = data?.signals ?? [];

  const sources = useMemo(
    () => [...new Set(signals.map((s) => s.source))].sort((a, b) => a.localeCompare(b, "ru")),
    [signals],
  );
  const groups = useMemo(
    () => [...new Set(signals.flatMap((s) => s.groups))].sort((a, b) => a.localeCompare(b, "ru")),
    [signals],
  );

  const scoped = useMemo(
    () => signals.filter((s) => (!source || s.source === source) && (!group || s.groups.includes(group))),
    [signals, source, group],
  );

  const counts = useMemo(
    () => ({
      new: scoped.filter((s) => s.status === "new").length,
      accepted: scoped.filter((s) => s.status === "accepted").length,
      rejected: scoped.filter((s) => s.status === "rejected").length,
    }),
    [scoped],
  );

  const shown = useMemo(() => scoped.filter((s) => s.status === status), [scoped, status]);
  const current = status === "new" ? shown[0] : undefined;
  const nextCard = status === "new" ? shown[1] : undefined;

  const setSignalStatus = useCallback(async (id: number, next: StudioSignalStatus) => {
    setBusyId(id);
    try {
      const res = await studioPost<{ signal: StudioSignal }>("signal_status", { id, status: next });
      setData((prev) =>
        prev
          ? { ...prev, signals: prev.signals.map((s) => (s.id === id ? res.signal : s)) }
          : prev,
      );
      return true;
    } catch (err) {
      toast({ title: err instanceof Error ? err.message : "Не\u00A0удалось сохранить статус", tone: "error" });
      return false;
    } finally {
      setBusyId((cur) => (cur === id ? null : cur));
    }
  }, []);

  const decide = useCallback(
    async (dir: Dir) => {
      if (!current) return false;
      const ok = await setSignalStatus(current.id, dir === "right" ? "accepted" : "rejected");
      if (ok) setHistory((h) => [...h.slice(-30), current.id]);
      return ok;
    },
    [current, setSignalStatus],
  );

  const undo = useCallback(async () => {
    const id = history[history.length - 1];
    if (!id) return;
    if (await setSignalStatus(id, "new")) {
      setHistory((h) => h.slice(0, -1));
    }
  }, [history, setSignalStatus]);

  const convertToDeal = useCallback(
    async (sig: StudioSignal) => {
      if (sig.deal_id) {
        onOpenDeal(sig.deal_id);
        return;
      }
      setBusyId(sig.id);
      try {
        const res = await studioPost<{ deal: Deal; signal: StudioSignal }>("signal_to_deal", { id: sig.id });
        setData((prev) =>
          prev
            ? { ...prev, signals: prev.signals.map((s) => (s.id === sig.id ? res.signal : s)) }
            : prev,
        );
        toast({ title: `Создана сделка «${res.deal.title}»`, tone: "success" });
        onOpenDeal(res.deal.id);
      } catch (err) {
        toast({ title: err instanceof Error ? err.message : "Не\u00A0удалось создать сделку", tone: "error" });
      } finally {
        setBusyId((cur) => (cur === sig.id ? null : cur));
      }
    },
    [onOpenDeal],
  );

  const throwRef = useRef<((d: Dir) => void) | null>(null);
  const undoRef = useRef(undo);
  useEffect(() => {
    undoRef.current = undo;
  }, [undo]);

  // Горячие клавиши в режиме свайпов: ← скрыть, → в избранное, Z — отменить.
  useEffect(() => {
    if (status !== "new" || mode !== "swipe") return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("input,textarea,select,[contenteditable]")) return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        throwRef.current?.("left");
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        throwRef.current?.("right");
      } else if (e.key.toLowerCase() === "z" || e.key.toLowerCase() === "я") {
        e.preventDefault();
        undoRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [status, mode]);

  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!data) return <Loading />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Статус сигналов" className="inline-flex rounded-lg border bg-muted/40 p-0.5">
          {STATUS_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={status === t.key}
              onClick={() => setStatus(t.key)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors",
                status === t.key
                  ? "bg-background font-medium text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <span>{t.label}</span>
              <span className="text-xs tabular-nums text-muted-foreground">{counts[t.key]}</span>
            </button>
          ))}
        </div>

        {sources.length > 1 && (
          <select
            aria-label="Источник сигнала"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="h-9 rounded-md border bg-background px-2.5 text-sm"
          >
            <option value="">Все источники</option>
            {sources.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        )}

        {groups.length > 1 && (
          <select
            aria-label="Тема сигнала"
            value={group}
            onChange={(e) => setGroup(e.target.value)}
            className="h-9 rounded-md border bg-background px-2.5 text-sm"
          >
            <option value="">Все темы</option>
            {groups.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        )}

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {data.sync_at && (
            <span className="text-xs text-muted-foreground">
              обновлено: {formatDateTime(data.sync_at)}
            </span>
          )}
          {status === "new" && (
            <div className="inline-flex rounded-lg border bg-muted/40 p-0.5">
              <button
                type="button"
                onClick={() => setMode("swipe")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition-colors",
                  mode === "swipe"
                    ? "bg-background font-medium text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Layers className="size-3.5" aria-hidden="true" />
                Свайпы
              </button>
              <button
                type="button"
                onClick={() => setMode("list")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition-colors",
                  mode === "list"
                    ? "bg-background font-medium text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <List className="size-3.5" aria-hidden="true" />
                Список
              </button>
            </div>
          )}
        </div>
      </div>

      {status === "new" && mode === "swipe" ? (
        <div className="py-2">
          {current ? (
            <>
              <div className="flex items-center justify-center gap-5">
                <button
                  type="button"
                  onClick={() => throwRef.current?.("left")}
                  aria-label="Скрыть (стрелка влево)"
                  title="Скрыть (←)"
                  className="hidden size-14 shrink-0 items-center justify-center rounded-full border bg-card text-destructive shadow-sm transition-colors hover:bg-destructive hover:text-destructive-foreground md:flex"
                >
                  <CircleX className="size-6" aria-hidden="true" />
                </button>

                <div className="relative w-full max-w-xl select-none">
                  {nextCard && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-3 -bottom-2.5 top-2.5 rounded-xl border bg-card/60"
                    />
                  )}
                  <SwipeSignalCard
                    key={current.id}
                    signal={current}
                    busy={busyId === current.id}
                    onDecide={decide}
                    onToDeal={() => convertToDeal(current)}
                    throwRef={throwRef}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => throwRef.current?.("right")}
                  aria-label="В\u00A0избранное (стрелка вправо)"
                  title="В\u00A0избранное (→)"
                  className="hidden size-14 shrink-0 items-center justify-center rounded-full border bg-card text-emerald-600 shadow-sm transition-colors hover:bg-emerald-600 hover:text-white md:flex"
                >
                  <Star className="size-6" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-sm text-muted-foreground">
                <Button variant="outline" className="md:hidden" onClick={() => throwRef.current?.("left")}>
                  <CircleX className="mr-1.5 size-4 text-destructive" aria-hidden="true" />
                  Скрыть
                </Button>
                <Button variant="outline" className="md:hidden" onClick={() => throwRef.current?.("right")}>
                  <Star className="mr-1.5 size-4 text-emerald-600" aria-hidden="true" />
                  В\u00A0избранное
                </Button>
                {history.length > 0 && (
                  <Button variant="ghost" size="sm" onClick={undo} aria-label="Отменить последнее решение (Z)">
                    <RotateCcw className="mr-1.5 size-4" aria-hidden="true" />
                    Отменить
                  </Button>
                )}
                <span className="hidden text-xs md:inline">
                  ← скрыть · → в\u00A0избранное · Z\u00A0— отменить · осталось {shown.length}
                </span>
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-dashed px-6 py-14 text-center text-sm text-muted-foreground">
              <p>
                {signals.length
                  ? "Все сигналы разобраны. Новые придут после очередной синхронизации."
                  : "Сигналов пока нет. Они появятся после синхронизации из NikitOS."}
              </p>
              {history.length > 0 && (
                <Button variant="outline" size="sm" className="mt-4" onClick={undo}>
                  <RotateCcw className="mr-1.5 size-4" aria-hidden="true" />
                  Вернуть последний сигнал
                </Button>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {!shown.length ? (
            <div className="rounded-xl border border-dashed px-6 py-12 text-center text-sm text-muted-foreground">
              {status === "accepted"
                ? "В избранном пока пусто. Смахните карточку вправо в разделе «Разбор»."
                : status === "rejected"
                  ? "Скрытых сигналов нет."
                  : "В этом разделе пока нет сигналов."}
            </div>
          ) : (
            <ol aria-label="Список сигналов" className="space-y-3">
              {shown.map((sig) => (
                <li key={sig.id}>
                  <SignalListCard
                    signal={sig}
                    busy={busyId === sig.id}
                    onStatus={(next) => setSignalStatus(sig.id, next)}
                    onToDeal={() => convertToDeal(sig)}
                  />
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}

function SignalMeta({ signal }: { signal: StudioSignal }) {
  return (
    <header className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-muted-foreground">
      <span className="text-sm font-semibold text-foreground">{signal.author || signal.chat}</span>
      <span>· {signal.source === signal.chat ? signal.source : `${signal.source} · ${signal.chat}`}</span>
      <span>· {formatDateTime(signal.ts)}</span>
      {signal.groups.length > 0 && (
        <span className="ml-auto flex flex-wrap gap-1">
          {signal.groups.map((g) => (
            <span key={g} className="rounded-full border bg-muted/50 px-2 py-0.5 text-[11px] text-foreground">
              {g}
            </span>
          ))}
        </span>
      )}
    </header>
  );
}

function SwipeSignalCard({
  signal,
  busy,
  onDecide,
  onToDeal,
  throwRef,
}: {
  signal: StudioSignal;
  busy: boolean;
  onDecide: (dir: Dir) => Promise<boolean>;
  onToDeal: () => void;
  throwRef: MutableRefObject<((d: Dir) => void) | null>;
}) {
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [out, setOut] = useState<Dir | null>(null);
  const start = useRef<{ x: number; y: number; id: number; locked: boolean } | null>(null);
  const flying = useRef(false);

  const fly = useCallback(
    (dir: Dir) => {
      if (flying.current) return;
      flying.current = true;
      setOut(dir);
      window.setTimeout(async () => {
        if (await onDecide(dir)) return;
        flying.current = false;
        setOut(null);
        setDx(0);
      }, 200);
    },
    [onDecide],
  );

  useEffect(() => {
    throwRef.current = fly;
    return () => {
      throwRef.current = null;
    };
  }, [fly, throwRef]);

  const tx = out === "left" ? -520 : out === "right" ? 520 : dx;
  const rot = out === "left" ? -18 : out === "right" ? 18 : dx / 24;
  const acceptOpacity = out === "right" ? 1 : Math.min(1, Math.max(0, (dx - 24) / (SWIPE_THRESHOLD - 24)));
  const rejectOpacity = out === "left" ? 1 : Math.min(1, Math.max(0, (-dx - 24) / (SWIPE_THRESHOLD - 24)));

  return (
    <article
      onPointerDown={(e) => {
        if (out || (e.target as HTMLElement).closest("a,button")) return;
        start.current = { x: e.clientX, y: e.clientY, id: e.pointerId, locked: false };
      }}
      onPointerMove={(e) => {
        const s = start.current;
        if (!s || s.id !== e.pointerId) return;
        const x = e.clientX - s.x;
        const y = e.clientY - s.y;
        if (!s.locked && Math.abs(x) > 8 && Math.abs(x) > Math.abs(y)) {
          s.locked = true;
          setDragging(true);
          e.currentTarget.setPointerCapture(e.pointerId);
        }
        if (s.locked) setDx(x);
      }}
      onPointerUp={(e) => {
        const s = start.current;
        if (!s || s.id !== e.pointerId) return;
        start.current = null;
        setDragging(false);
        if (dx >= SWIPE_THRESHOLD) fly("right");
        else if (dx <= -SWIPE_THRESHOLD) fly("left");
        else setDx(0);
      }}
      onPointerCancel={() => {
        start.current = null;
        setDragging(false);
        setDx(0);
      }}
      style={{
        transform: `translate3d(${tx}px, 0, 0) rotate(${rot}deg)`,
        opacity: out ? 0 : 1,
        transition: dragging ? "none" : "transform 200ms ease-out, opacity 200ms ease-out",
        touchAction: "pan-y",
      }}
      className="relative cursor-grab rounded-xl border bg-card p-5 shadow-sm active:cursor-grabbing"
    >
      {acceptOpacity > 0.02 && (
        <div
          aria-hidden="true"
          style={{ opacity: acceptOpacity }}
          className="pointer-events-none absolute left-5 top-5 z-10 -rotate-12 rounded-md border-2 border-emerald-600 bg-background/90 px-3 py-1 text-sm font-bold tracking-wide text-emerald-600"
        >
          ИЗБРАННОЕ
        </div>
      )}
      {rejectOpacity > 0.02 && (
        <div
          aria-hidden="true"
          style={{ opacity: rejectOpacity }}
          className="pointer-events-none absolute right-5 top-5 z-10 rotate-12 rounded-md border-2 border-destructive bg-background/90 px-3 py-1 text-sm font-bold tracking-wide text-destructive"
        >
          СКРЫТЬ
        </div>
      )}

      <SignalMeta signal={signal} />

      <p className="max-h-[48vh] overflow-y-auto whitespace-pre-wrap break-words text-[15px] leading-relaxed text-foreground">
        {signal.text}
      </p>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <span className="text-xs text-muted-foreground">
          {signal.contact ? (
            <>
              Контакт: <span className="font-medium text-foreground">@{signal.contact}</span>
            </>
          ) : (
            "Контакт в\u00A0сообщении"
          )}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {signal.link && (
            <Button size="sm" variant="ghost" asChild>
              <a href={signal.link} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="mr-1.5 size-3.5" aria-hidden="true" />
                Оригинал
              </a>
            </Button>
          )}
          <Button size="sm" variant="default" disabled={busy} onClick={onToDeal}>
            <Briefcase className="mr-1.5 size-3.5" aria-hidden="true" />
            {signal.deal_id ? "Открыть сделку" : "В\u00A0сделку"}
          </Button>
        </div>
      </div>
    </article>
  );
}

function SignalListCard({
  signal,
  busy,
  onStatus,
  onToDeal,
}: {
  signal: StudioSignal;
  busy: boolean;
  onStatus: (next: StudioSignalStatus) => void;
  onToDeal: () => void;
}) {
  return (
    <article className="rounded-xl border bg-card p-4">
      <SignalMeta signal={signal} />
      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">{signal.text}</p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <span className="text-xs text-muted-foreground">
          {signal.contact ? (
            <>
              Контакт: <span className="font-medium text-foreground">@{signal.contact}</span>
            </>
          ) : (
            signal.source
          )}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {signal.link && (
            <Button size="sm" variant="ghost" asChild>
              <a href={signal.link} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="mr-1.5 size-3.5" aria-hidden="true" />
                Оригинал
              </a>
            </Button>
          )}
          {signal.status !== "accepted" && (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => onStatus("accepted")}>
              <Star className="mr-1.5 size-3.5 text-emerald-600" aria-hidden="true" />
              В\u00A0избранное
            </Button>
          )}
          {signal.status !== "rejected" && (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => onStatus("rejected")}>
              <CircleX className="mr-1.5 size-3.5 text-destructive" aria-hidden="true" />
              Скрыть
            </Button>
          )}
          {signal.status !== "new" && (
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => onStatus("new")}>
              В\u00A0разбор
            </Button>
          )}
          <Button size="sm" variant="default" disabled={busy} onClick={onToDeal}>
            <Briefcase className="mr-1.5 size-3.5" aria-hidden="true" />
            {signal.deal_id ? "Открыть сделку" : "В\u00A0сделку"}
          </Button>
        </div>
      </div>
    </article>
  );
}
