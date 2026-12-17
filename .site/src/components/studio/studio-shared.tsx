"use client";

// Общие части Студии: состояния экрана, поля формы, история изменений, подтверждение.
import { useEffect, useId, type ReactNode } from "react";
import { Dialog } from "radix-ui";
import { AlertTriangle, Loader2, Lock, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ACTION_LABELS, FIELD_LABELS, formatDateTime, formatRub, OUTCOME_LABELS, type HistoryEntry, StudioApiError } from "@/lib/studio";
import { cn } from "@/lib/utils";

export const INPUT =
  "h-9 w-full rounded-md border bg-background px-3 text-sm outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-[invalid=true]:border-red-500";

export function Loading({ label = "Загружаем…" }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
      {label}
    </div>
  );
}

/** Ошибка экрана: нет прав, сессия истекла, сеть. */
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const status = error instanceof StudioApiError ? error.status : 0;
  const message = error instanceof Error ? error.message : "Что-то пошло не так";
  const expired = status === 401;
  const denied = status === 403;
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-xl border bg-card p-5 text-sm">
      <p className="flex items-center gap-2 font-medium">
        {denied || expired ? <Lock className="size-4" aria-hidden="true" /> : <AlertTriangle className="size-4 text-amber-500" aria-hidden="true" />}
        {denied ? "Раздел доступен команде студии" : expired ? "Войдите заново через бота" : "Не удалось загрузить данные"}
      </p>
      <p className="text-muted-foreground">{message}</p>
      {expired ? (
        <Button type="button" size="sm" onClick={() => window.location.reload()}>
          Войти заново
        </Button>
      ) : (
        onRetry && !denied && (
          <Button type="button" size="sm" variant="outline" onClick={onRetry}>
            Повторить
          </Button>
        )
      )}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">{children}</p>;
}

export function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: (props: { id: string; "aria-invalid": boolean; "aria-describedby"?: string }) => ReactNode;
}) {
  const id = useId();
  const msgId = `${id}-msg`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children({ id, "aria-invalid": Boolean(error), "aria-describedby": error || hint ? msgId : undefined })}
      {error ? (
        <p id={msgId} className="text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : (
        hint && (
          <p id={msgId} className="text-xs text-muted-foreground">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

/** Предупреждение при уходе со страницы с несохранённой формой. */
export function useUnsavedWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const onBefore = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", onBefore);
    return () => window.removeEventListener("beforeunload", onBefore);
  }, [dirty]);
}

function showValue(key: string, v: unknown, names: Record<number, string>): string {
  if (v === null || v === undefined || v === "") return "пусто";
  if (key === "amount" && typeof v === "number") return formatRub(v);
  if (key === "outcome" && typeof v === "string") return OUTCOME_LABELS[v] ?? v;
  if ((key === "owner_id" || key === "stage_id") && typeof v === "number") return names[v] ?? `№${v}`;
  if (key === "position" && typeof v === "number") return String(v + 1);
  if (key === "deleted_at" || key === "archived_at") return "да";
  if (Array.isArray(v)) return v.map((x) => names[x as number] ?? String(x)).join(" → ");
  return String(v);
}

/** История записи из журнала: кто, когда, что было и стало. */
export function HistoryList({ items, names = {} }: { items: HistoryEntry[]; names?: Record<number, string> }) {
  if (!items.length) return <p className="text-sm text-muted-foreground">Изменений пока нет.</p>;
  return (
    <ol className="space-y-3">
      {items.map((h) => {
        const keys = Object.keys(h.after ?? h.before ?? {}).filter((k) => k !== "with_client");
        return (
          <li key={h.id} className="border-l-2 pl-3 text-sm">
            <p>
              <span className="font-medium">{h.actor}</span> {ACTION_LABELS[h.action] ?? h.action}
              <span className="ml-2 text-xs text-muted-foreground">{formatDateTime(h.at)}</span>
            </p>
            {h.action !== "create" && keys.length > 0 && (
              <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                {keys.map((k) => (
                  <li key={k}>
                    {FIELD_LABELS[k] ?? k}: {h.before ? <s>{showValue(k, h.before[k], names)}</s> : null} → {showValue(k, h.after?.[k], names)}
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** Окно поверх экрана с заголовком и кнопкой закрытия. */
export function Modal({
  open,
  onOpenChange,
  title,
  children,
  wide,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/50" />
        <Dialog.Content
          aria-describedby={undefined}
          className={cn(
            "fixed left-1/2 top-1/2 z-[61] max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border bg-card p-4 text-foreground shadow-xl sm:p-6",
            wide ? "max-w-2xl" : "max-w-md",
          )}
        >
          <div className="mb-4 flex items-center justify-between gap-4">
            <Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title>
            <Dialog.Close asChild>
              <Button type="button" variant="ghost" size="icon" aria-label="Закрыть">
                <X aria-hidden="true" />
              </Button>
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Подтверждение необратимого или важного действия с названием записи. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  text,
  action,
  busy,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  text: ReactNode;
  action: string;
  busy?: boolean;
  onConfirm: () => void;
}) {
  return (
    <Modal open={open} onOpenChange={onOpenChange} title={title}>
      <div className="space-y-5 text-sm">
        <div className="text-muted-foreground">{text}</div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Отмена
          </Button>
          <Button type="button" onClick={onConfirm} disabled={busy}>
            {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
            {action}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/** Текст ошибки для поля формы из ответа сервера. */
export function fieldError(err: unknown, field: string): string | undefined {
  return err instanceof StudioApiError && err.field === field ? err.message : undefined;
}
