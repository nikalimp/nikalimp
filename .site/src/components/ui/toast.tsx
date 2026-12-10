"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";
import { cn } from "@/lib/utils";

type ToastTone = "success" | "error";
type ToastItem = { id: number; title: string; description?: string; tone: ToastTone; leaving?: boolean };

const EVENT = "nk-toast";
let seq = 0;

/** Показывает уведомление сверху по центру. Работает из любого места, если на странице есть <Toaster />. */
export function toast(input: { title: string; description?: string; tone?: ToastTone }) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<ToastItem>(EVENT, { detail: { id: ++seq, tone: "success", ...input } }));
}

export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const later = (fn: () => void, ms: number) => {
      const t = setTimeout(() => {
        timers.delete(t);
        fn();
      }, ms);
      timers.add(t);
    };
    const onToast = (e: Event) => {
      const item = (e as CustomEvent<ToastItem>).detail;
      setItems((prev) => [...prev.slice(-2), item]);
      later(() => setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, leaving: true } : x))), 4200);
      later(() => setItems((prev) => prev.filter((x) => x.id !== item.id)), 4500);
    };
    window.addEventListener(EVENT, onToast);
    return () => {
      window.removeEventListener(EVENT, onToast);
      timers.forEach(clearTimeout);
    };
  }, []);

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-4 z-[100] flex flex-col items-center gap-2 px-4 print:hidden"
    >
      {items.map((t) => (
        <div
          key={t.id}
          role="status"
          className={cn(
            "toast-in pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border bg-card/95 px-4 py-3 shadow-[0_12px_40px_-12px_rgb(0_0_0/0.35)] backdrop-blur",
            t.leaving && "toast-out",
          )}
        >
          {t.tone === "error" ? (
            <AlertCircle className="mt-0.5 size-5 shrink-0 text-red-600 dark:text-red-400" />
          ) : (
            <span className="toast-check mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
              <CheckCircle2 className="size-5" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{t.title}</p>
            {t.description && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{t.description}</p>}
          </div>
          <button
            type="button"
            aria-label="Закрыть уведомление"
            onClick={() => setItems((prev) => prev.filter((x) => x.id !== t.id))}
            className="-mr-1 inline-flex size-6 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
