"use client";

import { ArrowRight, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Плашка для гостя на месте клиентской функции: что это и как получить. */
export function ClientLocked({ title, text, onRequest }: { title: string; text: string; onRequest?: (trigger: HTMLButtonElement) => void }) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-xl bg-brand-bg p-6 text-foreground">
        <span className="inline-flex items-center gap-1.5  text-xs font-medium text-brand">
          <Lock aria-hidden="true" className="size-3.5" />
          Доступно для клиентов
        </span>
        <div>
          <h2 className="text-lg font-semibold">{title}</h2>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">{text}</p>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">
            Раздел откроется, когда проект перейдёт на сопровождение студии.
          </p>
        </div>
        {onRequest && (
          <Button type="button" aria-haspopup="dialog" onClick={(e) => onRequest(e.currentTarget)}>
            Обсудить сопровождение <ArrowRight aria-hidden="true" />
          </Button>
        )}
    </div>
  );
}
