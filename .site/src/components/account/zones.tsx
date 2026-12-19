"use client";

// Зоны доступа кабинета. Правила — specs/account.md, раздел «Зоны доступа».
// Админская зона: подпись «Администраторам» и инверсия темы внутри блока. Видят только сотрудники.
// Клиентская зона: подпись «Клиентам» и акцентный синий. Гость видит замок и плашку «Доступно для клиентов».
import type { ReactNode } from "react";
import { ArrowRight, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const ADMIN_LABEL = "Администраторам";
export const CLIENT_LABEL = "Клиентам";

export function ZoneLabel({ kind, className }: { kind: "admin" | "client"; className?: string }) {
  const Icon = kind === "admin" ? ShieldCheck : Sparkles;
  return (
    <p
      className={cn(
        "flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide",
        kind === "admin" ? "text-foreground" : "text-brand",
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-3.5" />
      {kind === "admin" ? ADMIN_LABEL : CLIENT_LABEL}
    </p>
  );
}

/** Блок только для сотрудников: подпись сверху, внутри инвертированная тема. */
export function AdminZone({ children, className, bodyClassName }: { children: ReactNode; className?: string; bodyClassName?: string }) {
  return (
    <section className={cn("space-y-2", className)} aria-label={ADMIN_LABEL}>
      <ZoneLabel kind="admin" />
      <div className={cn("zone-admin rounded-xl border p-4 sm:p-5 print:border-0 print:p-0", bodyClassName)}>{children}</div>
    </section>
  );
}

/** Блок для клиентов на сопровождении: подпись сверху, акцентный синий фон. */
export function ClientZone({ children, className, bodyClassName }: { children: ReactNode; className?: string; bodyClassName?: string }) {
  return (
    <section className={cn("space-y-2", className)} aria-label={CLIENT_LABEL}>
      <ZoneLabel kind="client" />
      <div className={cn("rounded-xl border border-brand/30 bg-brand-bg/60 p-4 sm:p-5 print:border-0 print:bg-transparent print:p-0", bodyClassName)}>
        {children}
      </div>
    </section>
  );
}

/** Плашка для гостя на месте клиентской функции: что это и как получить. */
export function ClientLocked({ title, text, onRequest }: { title: string; text: string; onRequest?: (trigger: HTMLButtonElement) => void }) {
  return (
    <ClientZone>
      <div className="flex flex-col items-start gap-4 py-6 sm:py-10">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/40 bg-background px-3 py-1 text-xs font-medium text-brand">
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
    </ClientZone>
  );
}
