"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ShoppingCart, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { accGet, accPost } from "@/lib/account";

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
  busy: boolean;
  loaded: boolean;
  change: (item: string, command: Command, projectId?: number, note?: string, selection?: string | null) => Promise<void>;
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
        .catch(() => { if (current && id === revision.current) setError("Не удалось загрузить корзину. Обновите страницу."); });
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
    <CartContext.Provider value={{ projectId, items, busy, loaded, change }}>
      {children}
      <div className="fixed right-4 z-40 flex w-[min(24rem,calc(100vw-2rem))] flex-col items-end gap-2" style={{ bottom: "calc(4rem + env(safe-area-inset-bottom))" }}>
        {open && (
          <section id="account-cart" aria-label="Корзина" className="w-full rounded-xl border bg-card p-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Корзина</h2>
              <Button variant="ghost" size="icon" aria-label="Закрыть корзину" onClick={() => setOpen(false)}><X /></Button>
            </div>
            {selected.length > 0 ? (
              <ul className="mt-2 max-h-[40vh] divide-y overflow-y-auto border-y">
                {selected.map((entry) => (
                  <li key={entry.selection} className="flex items-center justify-between gap-2 py-2 text-sm">
                    <div>
                      <p className="font-medium">{entry.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {entry.host ? `${entry.host} · ` : ""}
                        {entry.operation === "update" ? "Обновление заказано" : entry.operation === "add" ? "Добавление заказано" : "Услуга выбрана"}
                      </p>
                    </div>
                    <Button type="button" variant="ghost" size="icon" disabled={busy} aria-label={`Убрать ${entry.title}`} onClick={() => void change(entry.item, "remove", entry.projectId, "", entry.selection)}><X /></Button>
                  </li>
                ))}
              </ul>
            ) : <p className="my-3 text-sm text-muted-foreground" role="status">{sent ? "Заказ отправлен." : "Корзина пуста."}</p>}
            {error && <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">{error}</p>}
            {selected.length > 0 && <Button className="mt-3 w-full" disabled={busy} onClick={() => void checkout()}>Оформить заказ</Button>}
          </section>
        )}
        <Button size="lg" aria-expanded={open} aria-controls={open ? "account-cart" : undefined} onClick={() => { setOpen(!open); setSent(false); }}>
          <ShoppingCart /> Корзина{selected.length > 0 && ` · ${selected.length}`}
        </Button>
      </div>
    </CartContext.Provider>
  );
}
