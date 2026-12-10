"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { accGet, accPost } from "@/lib/account";
import { toast } from "@/components/ui/toast";
import { refreshEvents } from "./notifications-bell";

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
  error: string;
  change: (item: string, command: Command, projectId?: number, note?: string, selection?: string | null) => Promise<void>;
};
const CartContext = createContext<Cart | null>(null);
export const useAccountCart = () => useContext(CartContext);

export function AccountCart({ projectId, children }: { projectId: number; children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const revision = useRef(0);
  const mutating = useRef(false);

  useEffect(() => {
    let current = true;
    function refresh() {
      if (mutating.current) return;
      const id = ++revision.current;
      accGet<{ items: CartItem[] }>("cart")
        .then((result) => {
          if (current && id === revision.current) {
            setItems(result.items);
            setLoaded(true);
          }
        })
        .catch(() => {
          if (current && id === revision.current) setLoaded(true);
        });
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
    try {
      const result = await accPost<{ items: CartItem[] }>("cart_item", { project_id: pid, item, command, note, selection });
      setItems(result.items);
      if (command === "choose") {
        toast({ title: "Заявка отправлена", description: "Мы напишем вам в Telegram в течение рабочего дня." });
        refreshEvents();
      }
    } catch (e) {
      setError((e as Error).message);
      toast({ title: "Не удалось отправить заявку", description: (e as Error).message, tone: "error" });
    } finally {
      mutating.current = false;
      setBusy(false);
    }
  }

  return <CartContext.Provider value={{ projectId, items, busy, loaded, error, change }}>{children}</CartContext.Provider>;
}
