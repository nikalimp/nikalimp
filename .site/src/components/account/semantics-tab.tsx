"use client";

import { SemanticsTool } from "@/components/semantics-tool";
import { OrderButton } from "./order-banner";

export function SemanticsTab() {
  return (
    <div className="space-y-6">
      <SemanticsTool />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
        <p className="text-xs text-muted-foreground">
          Нужно полное семантическое ядро с кластеризацией и структурой страниц под ключ?
        </p>
        <OrderButton kind="semantics" label="Заказать сбор семантики" />
      </div>
    </div>
  );
}
