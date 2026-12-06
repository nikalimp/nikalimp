"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ShoppingBag, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { accGet, accPost } from "@/lib/account";
import { cn } from "@/lib/utils";

type CartItem = {
  projectId: number;
  host: string | null;
  item: string;
  title: string;
  ready: boolean;
  phase: "selected" | "working" | "finished" | null;
  operation: "add" | "update" | "service" | null;
  finishedAt: string | null;
  selection: string | null;
};

type Command = "ready" | "unready" | "choose" | "remove";
type Cart = {
  projectId: number;
  items: CartItem[];
  selected: CartItem[];
  busy: boolean;
  loaded: boolean;
  open: boolean;
  error: string;
  sent: boolean;
  setOpen: (open: boolean) => void;
  setSent: (sent: boolean) => void;
  change: (item: string, command: Command, projectId?: number, note?: string, selection?: string | null) => Promise<void>;
  checkout: () => Promise<void>;
};
const CartContext = createContext<Cart | null>(null);
export const useAccountCart = () => useContext(CartContext);

export function AccountCart({ projectId, children }: { projectId: number; children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const revision = useRef(0);
  const mutating = useRef(false);
  const selected = items.filter((item) => item.phase === "selected");

  useEffect(() => {
    let current = true;
    function refresh() {
      if (mutating.current) return;
      const id = ++revision.current;
      accGet<{ items: CartItem[] }>("cart")
        .then((result) => { if (current && id === revision.current) { setItems(result.items); setLoaded(true); } })
        .catch(() => { if (current && id === revision.current) setError("Не удалось загрузить заказ. Обновите страницу."); });
    }
    refresh();
    window.addEventListener("focus", refresh);
    return () => {
      current = false;
      window.removeEventListener("focus", refresh);
    };
  }, []);

  async function change(item: string, command: Command, pid = projectId, note = "", selection: string | null = null) {
    if (mutating.current) return;
    mutating.current = true;
    revision.current++;
    setBusy(true);
    setError("");
    setSent(false);
    try {
      const result = await accPost<{ items: CartItem[] }>("cart_item", { project_id: pid, item, command, note, selection });
      setItems(result.items);
    } catch (e) {
      setError((e as Error).message);
      setOpen(true);
    } finally {
      mutating.current = false;
      setBusy(false);
    }
  }

  async function checkout() {
    if (mutating.current || !selected.length) return;
    mutating.current = true;
    revision.current++;
    setBusy(true);
    setError("");
    try {
      const { items } = await accPost<{ items: CartItem[] }>("cart_checkout", { selection: selected.map((item) => item.selection) });
      setItems(items);
      setSent(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      mutating.current = false;
      setBusy(false);
    }
  }

  return (
    <CartContext.Provider value={{ projectId, items, selected, busy, loaded, open, error, sent, setOpen, setSent, change, checkout }}>
      {children}
    </CartContext.Provider>
  );
}

export function AccountOrderButton() {
  const cart = useAccountCart();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!cart?.open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        cart.setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") cart.setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [cart]);

  if (!cart) return null;
  const { items, selected, busy, open, error, sent, setOpen, setSent, change, checkout } = cart;
  const tracked = items.filter((item) => item.phase === "working" || item.phase === "finished");

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        title="Заказ"
        aria-label={selected.length > 0 ? `Заказ (${selected.length})` : "Заказ"}
        aria-expanded={open}
        aria-controls={open ? "account-order" : undefined}
        onClick={() => { setOpen(!open); setSent(false); }}
        className={cn(
          "relative inline-flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
          open && "bg-accent text-foreground",
        )}
      >
        <ShoppingBag className="size-4" />
        {selected.length > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-semibold leading-none text-white tabular-nums">
            {selected.length}
          </span>
        )}
      </button>

      {open && (
        <section
          id="account-order"
          aria-label="Заказ"
          className="absolute right-0 top-full z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-xl border bg-card p-4 shadow-xl"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Заказ</h2>
            <Button variant="ghost" size="icon" aria-label="Закрыть заказ" onClick={() => setOpen(false)}>
              <X className="size-4" />
            </Button>
          </div>
          {selected.length > 0 ? (
            <ul className="mt-2 max-h-[36vh] divide-y overflow-y-auto border-y">
              {selected.map((entry) => (
                <li key={entry.selection} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium">{entry.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {entry.host ? `${entry.host} · ` : ""}
                      {entry.operation === "update" ? "Обновление заказано" : entry.operation === "add" ? "Добавление заказано" : "Услуга выбрана"}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={busy}
                    aria-label={`Убрать ${entry.title}`}
                    onClick={() => void change(entry.item, "remove", entry.projectId, "", entry.selection)}
                  >
                    <X className="size-4" />
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="my-3 text-sm text-muted-foreground" role="status">
              {sent ? "Заказ отправлен." : "Новых позиций в заказе нет."}
            </p>
          )}
          {error && <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">{error}</p>}
          {selected.length > 0 && (
            <Button className="mt-3 w-full" disabled={busy} onClick={() => void checkout()}>
              Оформить заказ
            </Button>
          )}
          {tracked.length > 0 && (
            <div className="mt-3 border-t pt-3">
              <p className="mb-1.5 text-xs font-medium text-muted-foreground">Оформленные позиции</p>
              <ul className="max-h-36 space-y-1.5 overflow-y-auto text-xs">
                {tracked.map((entry, idx) => (
                  <li key={`${entry.projectId}-${entry.item}-${idx}`} className="flex items-center justify-between gap-2 rounded-md border bg-background px-2.5 py-1.5">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">{entry.title}</p>
                      {entry.host && <p className="truncate text-[11px] text-muted-foreground">{entry.host}</p>}
                    </div>
                    <span className={cn(
                      "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium",
                      entry.phase === "finished"
                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                        : "bg-amber-500/10 text-amber-700 dark:text-amber-400",
                    )}>
                      {entry.phase === "finished" ? "Готово" : "В работе"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
