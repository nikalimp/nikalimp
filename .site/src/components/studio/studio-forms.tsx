"use client";

// Формы Студии: сделка и клиент. Проверку делает сервер, ошибка показывается у поля.
import { useEffect, useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { parseRub, studioGet, studioPost, type Client, type Deal, type StaffMember, type Stage, StudioApiError } from "@/lib/studio";
import { Field, fieldError, INPUT, useUnsavedWarning } from "./studio-shared";

function errText(err: unknown) {
  return err instanceof Error ? err.message : "Не удалось сохранить";
}

// --- Сделка ------------------------------------------------------------------------------------------------

type DealFormProps = {
  deal?: Deal;
  stages: Stage[];
  staff: StaffMember[];
  initialClient?: Pick<Client, "id" | "name">;
  initialStageId?: number;
  onSaved: (deal: Deal) => void;
  onCancel: () => void;
};

export function DealForm({ deal, stages, staff, initialClient, initialStageId, onSaved, onCancel }: DealFormProps) {
  const openStages = stages.filter((s) => s.kind === "open" && !s.archived_at);
  const [title, setTitle] = useState(deal?.title ?? "");
  const [amount, setAmount] = useState(deal?.amount != null ? String(deal.amount) : "");
  const [ownerId, setOwnerId] = useState<string>(deal?.owner_id ? String(deal.owner_id) : "");
  const [stageId, setStageId] = useState<string>(String(initialStageId ?? openStages[0]?.id ?? ""));
  const [client, setClient] = useState<Pick<Client, "id" | "name"> | null>(
    deal ? { id: deal.client_id, name: deal.client_name ?? "" } : (initialClient ?? null),
  );
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const dirty = deal
    ? title !== deal.title || amount !== (deal.amount != null ? String(deal.amount) : "") || ownerId !== (deal.owner_id ? String(deal.owner_id) : "") || client?.id !== deal.client_id
    : Boolean(title || amount || client);
  useUnsavedWarning(dirty);

  const amountValue = parseRub(amount);
  const amountError = amountValue === undefined ? "Сумма: целое число рублей" : fieldError(error, "amount");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (amountValue === undefined) return;
    if (!client) {
      setError(new StudioApiError("Выберите клиента из списка", 400, "client_id"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const body: Record<string, unknown> = {
        client_id: client.id,
        title,
        amount: amountValue,
        owner_id: ownerId ? Number(ownerId) : null,
      };
      if (deal) {
        body.id = deal.id;
        body.updated_at = deal.updated_at;
      } else body.stage_id = Number(stageId);
      const res = await studioPost<{ deal: Deal }>("deal_save", body);
      toast({ title: deal ? "Сделка сохранена" : "Сделка создана" });
      onSaved(res.deal);
    } catch (err) {
      setError(err);
      if (!(err instanceof StudioApiError && err.field)) toast({ title: "Не сохранилось", description: errText(err), tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <ClientPicker value={client} onChange={setClient} error={fieldError(error, "client_id")} />
      <Field label="Название" error={fieldError(error, "title")}>
        {(p) => <input {...p} className={INPUT} value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} placeholder="Сайт для пекарни" required />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Сумма, ₽" error={amountError}>
          {(p) => <input {...p} className={`${INPUT} text-right tabular-nums`} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="50 000" />}
        </Field>
        <Field label="Ответственный" error={fieldError(error, "owner_id")}>
          {(p) => (
            <select {...p} className={INPUT} value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
              <option value="">Не выбран</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>
      {!deal && (
        <Field label="Этап" error={fieldError(error, "stage_id")}>
          {(p) => (
            <select {...p} className={INPUT} value={stageId} onChange={(e) => setStageId(e.target.value)}>
              {openStages.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          )}
        </Field>
      )}
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Отмена
        </Button>
        <Button type="submit" disabled={busy}>
          {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
          {deal ? "Сохранить" : "Создать сделку"}
        </Button>
      </div>
    </form>
  );
}

/** Выбор клиента: поиск по базе Студии или новый клиент по имени. */
function ClientPicker({
  value,
  onChange,
  error,
}: {
  value: Pick<Client, "id" | "name"> | null;
  onChange: (c: Pick<Client, "id" | "name"> | null) => void;
  error?: string;
}) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Client[]>([]);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (value) return;
    const t = setTimeout(() => {
      studioGet<{ clients: Client[] }>("clients", { q, page: 1 })
        .then((r) => setFound(r.clients.slice(0, 8)))
        .catch(() => setFound([]));
    }, 250);
    return () => clearTimeout(t);
  }, [q, value]);

  async function create() {
    const name = q.trim();
    if (!name) return;
    setCreating(true);
    try {
      const r = await studioPost<{ client: Client }>("client_save", { name });
      onChange(r.client);
      toast({ title: "Клиент добавлен", description: "Контакты можно заполнить в карточке клиента." });
    } catch (err) {
      toast({ title: "Клиент не добавлен", description: errText(err), tone: "error" });
    } finally {
      setCreating(false);
    }
  }

  return (
    <Field label="Клиент" error={error}>
      {(p) =>
        value ? (
          <div className="flex items-center justify-between gap-2 rounded-md border px-3 py-1.5 text-sm">
            <span id={p.id} className="truncate font-medium">
              {value.name}
            </span>
            <Button type="button" size="sm" variant="ghost" onClick={() => onChange(null)}>
              Сменить
            </Button>
          </div>
        ) : (
          <div className="space-y-1.5">
            <input {...p} className={INPUT} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Имя, Telegram или сайт" autoComplete="off" />
            <ul className="max-h-48 overflow-y-auto rounded-md border" aria-label="Найденные клиенты">
              {found.map((c) => (
                <li key={c.id}>
                  <button type="button" className="flex w-full items-center justify-between px-3 py-1.5 text-left text-sm hover:bg-accent" onClick={() => onChange(c)}>
                    <span className="truncate">{c.name}</span>
                    {c.telegram && <span className="ml-2 shrink-0 text-xs text-muted-foreground">@{c.telegram}</span>}
                  </button>
                </li>
              ))}
              {q.trim() && (
                <li>
                  <button type="button" disabled={creating} className="flex w-full items-center gap-1.5 px-3 py-1.5 text-left text-sm text-brand hover:bg-accent" onClick={create}>
                    {creating ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : <Plus className="size-3.5" aria-hidden="true" />}
                    Новый клиент «{q.trim()}»
                  </button>
                </li>
              )}
              {!q.trim() && !found.length && <li className="px-3 py-1.5 text-sm text-muted-foreground">Клиентов пока нет. Введите имя.</li>}
            </ul>
          </div>
        )
      }
    </Field>
  );
}

// --- Клиент ------------------------------------------------------------------------------------------------

const CLIENT_FIELDS = [
  { key: "name", label: "Имя или компания", max: 120, placeholder: "Пекарня «Колос»" },
  { key: "telegram", label: "Telegram", max: 33, placeholder: "@username" },
  { key: "contact", label: "Контакт", max: 200, placeholder: "Почта или телефон, если клиент дал их сам" },
  { key: "site", label: "Сайт", max: 200, placeholder: "example.ru" },
  { key: "source", label: "Источник", max: 60, placeholder: "Сайт, рекомендация, Telegram" },
] as const;

type ClientDraft = Record<(typeof CLIENT_FIELDS)[number]["key"] | "notes", string>;

function draftOf(c?: Client): ClientDraft {
  return {
    name: c?.name ?? "",
    telegram: c?.telegram ? `@${c.telegram}` : "",
    contact: c?.contact ?? "",
    site: c?.site ?? "",
    source: c?.source ?? "",
    notes: c?.notes ?? "",
  };
}

export function ClientForm({ client, onSaved, onCancel }: { client?: Client; onSaved: (c: Client) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState<ClientDraft>(draftOf(client));
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const initial = draftOf(client);
  const dirty = (Object.keys(draft) as (keyof ClientDraft)[]).some((k) => draft[k] !== initial[k]);
  useUnsavedWarning(dirty);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body: Record<string, unknown> = { ...draft };
      if (client) {
        body.id = client.id;
        body.updated_at = client.updated_at;
      }
      const r = await studioPost<{ client: Client }>("client_save", body);
      toast({ title: client ? "Клиент сохранён" : "Клиент добавлен" });
      onSaved(r.client);
    } catch (err) {
      setError(err);
      if (!(err instanceof StudioApiError && err.field)) toast({ title: "Не сохранилось", description: errText(err), tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        {CLIENT_FIELDS.map((f) => (
          <div key={f.key} className={f.key === "name" ? "sm:col-span-2" : undefined}>
            <Field label={f.label} error={fieldError(error, f.key)}>
              {(p) => (
                <input
                  {...p}
                  className={INPUT}
                  value={draft[f.key]}
                  maxLength={f.max}
                  placeholder={f.placeholder}
                  onChange={(e) => setDraft((d) => ({ ...d, [f.key]: e.target.value }))}
                />
              )}
            </Field>
          </div>
        ))}
      </div>
      <Field label="Заметки" error={fieldError(error, "notes")} hint="До 4000 символов. Только то, что нужно для работы.">
        {(p) => (
          <textarea
            {...p}
            className={`${INPUT} h-28 py-2`}
            value={draft.notes}
            maxLength={4000}
            onChange={(e) => setDraft((d) => ({ ...d, notes: e.target.value }))}
          />
        )}
      </Field>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Отмена
        </Button>
        <Button type="submit" disabled={busy}>
          {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
          {client ? "Сохранить" : "Добавить клиента"}
        </Button>
      </div>
    </form>
  );
}
