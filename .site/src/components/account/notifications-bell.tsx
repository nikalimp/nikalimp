"use client";

import { useEffect, useRef, useState } from "react";
import { Bell, CalendarDays, Globe, LogIn, MessageCircle, SearchCheck, Send, Sparkles } from "lucide-react";
import { accGet, accPost } from "@/lib/account";
import { cn } from "@/lib/utils";

type EventItem = { id: number; kind: string; title: string; body: string | null; author: string; created_at: string; read_at: string | null };

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  audit: SearchCheck,
  order: Send,
  login: LogIn,
  project: Globe,
  booking: CalendarDays,
  message: MessageCircle,
  onboarding: Sparkles,
};

/** Событие, после которого колокольчик перечитывает ленту (заявка, аудит). */
export const EVENTS_REFRESH = "nk-events-refresh";
export function refreshEvents() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENTS_REFRESH));
}

function ago(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "только что";
  if (s < 3600) return `${Math.floor(s / 60)} мин назад`;
  if (s < 86400) return `${Math.floor(s / 3600)} ч назад`;
  return new Date(iso).toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
}

/** Колокольчик: все действия клиента и сообщения Ника в одной ленте. Счётчик — непрочитанные сообщения Ника. */
export function NotificationsBell() {
  const [items, setItems] = useState<EventItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [pulse, setPulse] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const lastTop = useRef(0);

  async function load() {
    try {
      const res = await accGet<{ items: EventItem[]; unread: number }>("events");
      setItems(res.items);
      setUnread(res.unread);
      const top = res.items[0]?.id ?? 0;
      if (lastTop.current && top > lastTop.current) setPulse(true);
      lastTop.current = top;
    } catch {
      // лента вторична
    }
  }

  useEffect(() => {
    void load();
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    window.addEventListener(EVENTS_REFRESH, onFocus);
    const t = setInterval(onFocus, 60_000);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener(EVENTS_REFRESH, onFocus);
      clearInterval(t);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function toggle() {
    const next = !open;
    setOpen(next);
    setPulse(false);
    if (next && unread > 0) {
      setUnread(0);
      void accPost("events_read").catch(() => {});
    }
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-label={unread ? `Уведомления: ${unread} новых` : "Уведомления"}
        className="relative inline-flex size-8 items-center justify-center rounded-full border bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        <Bell className={cn("size-4", pulse && "shake-x")} onAnimationEnd={() => setPulse(false)} />
        {unread > 0 && (
          <span className="pop-check absolute -right-1 -top-1 flex min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold leading-4 text-white tabular-nums">
            {unread}
          </span>
        )}
      </button>

      {open && (
        <div className="toast-in absolute right-0 top-full z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border bg-card shadow-xl">
          <p className="border-b px-4 py-2.5 text-sm font-semibold">Уведомления</p>
          {items.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-muted-foreground">Здесь появятся ваши заявки, проверки сайта и сообщения от нас.</p>
          ) : (
            <ul className="max-h-[60vh] divide-y overflow-y-auto">
              {items.map((it) => {
                const Icon = ICONS[it.kind] ?? Bell;
                const fromNik = it.author === "nik";
                return (
                  <li key={it.id} className={cn("flex gap-3 px-4 py-3", fromNik && !it.read_at && "bg-brand-bg/50")}>
                    <span
                      className={cn(
                        "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full",
                        fromNik ? "bg-brand text-white" : "bg-muted text-muted-foreground",
                      )}
                    >
                      <Icon className="size-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-foreground">{it.title}</p>
                      {it.body && <p className="mt-0.5 whitespace-pre-line text-xs text-muted-foreground">{it.body}</p>}
                      <p className="mt-1 text-[11px] text-muted-foreground">{ago(it.created_at)}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
