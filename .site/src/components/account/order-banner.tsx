"use client";

import { useState } from "react";
import { Check, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { accPost } from "@/lib/account";
import { useAccountCart } from "./account-cart";

export function OrderButton({
  kind,
  label = "Заказать настройку",
  note = "",
  variant = "default",
  size = "sm",
  className,
}: {
  kind: string;
  label?: string;
  note?: string;
  variant?: "default" | "outline" | "secondary" | "ghost";
  size?: "sm" | "default" | "lg";
  className?: string;
}) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [err, setErr] = useState("");
  const cart = useAccountCart();
  const item = cart?.items.find((entry) => entry.item === `service:${kind}` && entry.projectId === cart.projectId);
  const orderStatus = item?.phase === "selected" ? "Выбрано в корзине" : item?.phase === "working" ? "В процессе" : null;

  async function send() {
    if (cart) {
      await cart.change(`service:${kind}`, "choose", cart.projectId, note);
      return;
    }
    setState("busy");
    setErr("");
    try {
      await accPost("order", { kind, note });
      setState("done");
    } catch (e) {
      setErr((e as Error).message);
      setState("error");
    }
  }

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <Button type="button" variant={variant} size={size} disabled={state === "busy" || state === "done" || (cart ? !cart.loaded || cart.busy || Boolean(orderStatus) : false)} onClick={send} className={className}>
        {state === "busy" ? <Loader2 className="size-3.5 animate-spin" /> : state === "done" ? <Check className="size-3.5" /> : null}
        {orderStatus ?? (state === "done" ? "Заявка отправлена" : label)}
      </Button>
      {state === "error" && err && <span className="text-[11px] text-red-600 dark:text-red-400">{err}</span>}
    </div>
  );
}

export function DemoBanner({
  title,
  description,
  kind,
  cta = "Заказать настройку",
}: {
  title: string;
  description: string;
  kind: string;
  cta?: string;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-brand/30 bg-brand-bg/60 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="border-brand/40 bg-background text-[11px] font-medium text-brand">
            <Sparkles className="mr-1 size-3" />
            Пример · nikalimp.ru
          </Badge>
          <span className="text-sm font-medium">{title}</span>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>
      </div>
      <OrderButton kind={kind} label={cta} className="shrink-0" />
    </div>
  );
}
