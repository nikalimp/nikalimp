"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Calendar, Check, Copy, ExternalLink, FileText, Mic, Plus, Search, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  studioGet,
  studioPost,
  type StaffMember,
  type StudioCall,
  type StudioCallTask,
} from "@/lib/studio";
import { ErrorState, INPUT, Loading } from "./studio-shared";

type ClientOpt = { id: number; name: string; site: string | null };
type DealOpt = { id: number; client_id: number; title: string };
type CallsResp = {
  calls: StudioCall[];
  clients: ClientOpt[];
  deals: DealOpt[];
  today: string;
};
type CallDetailResp = {
  call: StudioCall;
  tasks: StudioCallTask[];
  agenda_notes: { id: number; author: number; body: string; created_at: string }[];
};

const SOURCE_LABELS: Record<string, string> = {
  local: "Запись Mac",
  tldv: "tl;dv",
  manual: "Вручную",
};

const STATUS_LABELS: Record<string, string> = {
  open: "К выполнению",
  doing: "В работе",
  waiting: "Ждём ответа",
  done: "Готово",
  reviewed: "Проверено",
  sent: "Отправлено",
};

function formatDuration(sec: number | null | undefined): string {
  if (!sec || sec <= 0) return "";
  const m = Math.round(sec / 60);
  if (m < 60) return `${m} мин`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem ? `${h} ч ${rem} мин` : `${h} ч`;
}

function formatDateRu(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("ru-RU", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Europe/Moscow",
  });
}

type CallFormState = {
  id?: number;
  title: string;
  call_date: string;
  duration_min: string;
  source: "local" | "tldv" | "manual";
  recording_url: string;
  participants: string;
  client_id: string;
  summary: string;
  transcript: string;
};

export function StudioCalls({
  admin,
  staff,
  userId,
  params,
}: {
  admin: boolean;
  staff: StaffMember[];
  userId: number;
  params: Record<string, string>;
}) {
  const [data, setData] = useState<CallsResp | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [selectedId, setSelectedId] = useState<number | null>(() =>
    params.id && /^\d+$/.test(params.id) ? Number(params.id) : null,
  );
  const [detail, setDetail] = useState<CallDetailResp | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [q, setQ] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<CallFormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Быстрое добавление задачи со звонка
  const [taskTitle, setTaskTitle] = useState("");
  const [taskOwner, setTaskOwner] = useState<number>(userId);
  const [taskDue, setTaskDue] = useState("");
  const [taskSaving, setTaskSaving] = useState(false);
  const [taskError, setTaskError] = useState<string | null>(null);
  const newHandled = useRef(false);

  const loadList = useCallback(async () => {
    setError(null);
    try {
      const res = await studioGet<CallsResp>("calls");
      setData(res);
      setTaskDue((prev) => prev || res.today);
      setSelectedId((prev) => prev ?? res.calls[0]?.id ?? null);
    } catch (e) {
      setError(e);
    }
  }, []);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const loadDetail = useCallback(async (id: number) => {
    setDetailLoading(true);
    try {
      const res = await studioGet<CallDetailResp>("call", { id });
      setDetail(res);
    } catch (e) {
      setError(e);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedId) void loadDetail(selectedId);
    else setDetail(null);
  }, [selectedId, loadDetail]);

  const openNewForm = useCallback(
    (dateOverride?: string) => {
      const date = dateOverride || data?.today || new Date().toISOString().slice(0, 10);
      setForm({
        title: `Планёрка ${date}`,
        call_date: date,
        duration_min: "",
        source: "manual",
        recording_url: "",
        participants: staff.map((s) => s.name).join(", "),
        client_id: "",
        summary: "",
        transcript: "",
      });
      setFormError(null);
      setFormOpen(true);
    },
    [data?.today, staff],
  );

  useEffect(() => {
    if (data && params.new && /^\d{4}-\d{2}-\d{2}$/.test(params.new) && !newHandled.current) {
      newHandled.current = true;
      openNewForm(params.new);
    }
  }, [data, params.new, openNewForm]);

  const openEditForm = (call: StudioCall) => {
    setForm({
      id: call.id,
      title: call.title,
      call_date: call.call_date,
      duration_min: call.duration_sec ? String(Math.round(call.duration_sec / 60)) : "",
      source: call.source,
      recording_url: call.recording_url ?? "",
      participants: call.participants ?? "",
      client_id: call.client_id ? String(call.client_id) : "",
      summary: call.summary ?? "",
      transcript: call.transcript ?? "",
    });
    setFormError(null);
    setFormOpen(true);
  };

  const filtered = useMemo(() => {
    if (!data) return [];
    const s = q.trim().toLowerCase();
    if (!s) return data.calls;
    return data.calls.filter(
      (c) =>
        c.title.toLowerCase().includes(s) ||
        c.summary.toLowerCase().includes(s) ||
        (c.participants ?? "").toLowerCase().includes(s) ||
        (c.client_name ?? "").toLowerCase().includes(s) ||
        c.call_date.includes(s),
    );
  }, [data, q]);

  const staffName = (id: number | null) =>
    staff.find((s) => s.id === id)?.name ?? (id ? "Сотрудник" : "Без ответственного");

  const submitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setFormError(null);
    try {
      const durMin = form.duration_min.trim() ? Number(form.duration_min.trim()) : null;
      const res = await studioPost<{ id: number }>("call_save", {
        id: form.id,
        title: form.title.trim(),
        call_date: form.call_date,
        duration_sec: durMin && Number.isFinite(durMin) && durMin > 0 ? Math.round(durMin * 60) : null,
        source: form.source,
        recording_url: form.recording_url.trim() || null,
        participants: form.participants.trim(),
        client_id: form.client_id ? Number(form.client_id) : null,
        summary: form.summary.trim(),
        transcript: form.transcript.trim(),
      });
      setFormOpen(false);
      await loadList();
      setSelectedId(res.id);
      await loadDetail(res.id);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Не удалось сохранить запись");
    } finally {
      setSaving(false);
    }
  };

  const deleteCall = async (call: StudioCall) => {
    if (!window.confirm(`Удалить запись «${call.title}»?`)) return;
    try {
      await studioPost("call_delete", { id: call.id });
      setSelectedId(null);
      setDetail(null);
      await loadList();
    } catch (err) {
      setError(err);
    }
  };

  const submitTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !taskTitle.trim()) return;
    setTaskSaving(true);
    setTaskError(null);
    try {
      await studioPost("call_task_add", {
        call_id: detail.call.id,
        title: taskTitle.trim(),
        owner_id: taskOwner,
        due: taskDue || data?.today,
      });
      setTaskTitle("");
      await loadDetail(detail.call.id);
      await loadList();
    } catch (err) {
      setTaskError(err instanceof Error ? err.message : "Не удалось создать задачу");
    } finally {
      setTaskSaving(false);
    }
  };

  const copyTranscript = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // буфер недоступен
    }
  };

  if (error && !data) return <ErrorState error={error} onRetry={loadList} />;
  if (!data) return <Loading />;

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Записи звонков</h2>
          <p className="text-sm text-muted-foreground">
            Планёрки и клиентские созвоны: ссылки на аудио, саммари, транскрипты и задачи команды.
          </p>
        </div>
        <Button size="sm" onClick={() => openNewForm()}>
          <Plus className="mr-1.5 size-4" />
          Добавить запись
        </Button>
      </div>

      {formOpen && form && (
        <form onSubmit={submitForm} className="space-y-3 rounded-lg border bg-card p-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">{form.id ? "Редактировать запись" : "Новая запись звонка"}</h3>
            <Button type="button" variant="ghost" size="sm" onClick={() => setFormOpen(false)}>
              Закрыть
            </Button>
          </div>
          {formError && (
            <p role="alert" className="text-sm text-destructive">
              {formError}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs font-medium">
              Название встречи
              <input
                required
                maxLength={160}
                className={INPUT}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1 text-xs font-medium">
                Дата (МСК)
                <input
                  required
                  type="date"
                  className={INPUT}
                  value={form.call_date}
                  onChange={(e) => setForm({ ...form, call_date: e.target.value })}
                />
              </label>
              <label className="space-y-1 text-xs font-medium">
                Длительность (мин)
                <input
                  type="number"
                  min={1}
                  max={1440}
                  placeholder="45"
                  className={INPUT}
                  value={form.duration_min}
                  onChange={(e) => setForm({ ...form, duration_min: e.target.value })}
                />
              </label>
            </div>
            <label className="space-y-1 text-xs font-medium">
              Ссылка на запись (Google Диск или tl;dv)
              <input
                type="url"
                placeholder="https://drive.google.com/…"
                className={INPUT}
                value={form.recording_url}
                onChange={(e) => setForm({ ...form, recording_url: e.target.value })}
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1 text-xs font-medium">
                Источник
                <select
                  className={INPUT}
                  value={form.source}
                  onChange={(e) => setForm({ ...form, source: e.target.value as CallFormState["source"] })}
                >
                  <option value="local">Запись Mac</option>
                  <option value="tldv">tl;dv</option>
                  <option value="manual">Вручную</option>
                </select>
              </label>
              <label className="space-y-1 text-xs font-medium">
                Клиент (опционально)
                <select
                  className={INPUT}
                  value={form.client_id}
                  onChange={(e) => setForm({ ...form, client_id: e.target.value })}
                >
                  <option value="">Внутренняя планёрка</option>
                  {data.clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
          <label className="block space-y-1 text-xs font-medium">
            Участники
            <input
              maxLength={500}
              placeholder="Ник, Алёна"
              className={INPUT}
              value={form.participants}
              onChange={(e) => setForm({ ...form, participants: e.target.value })}
            />
          </label>
          <label className="block space-y-1 text-xs font-medium">
            Саммари и решения
            <textarea
              rows={4}
              maxLength={8000}
              placeholder="Главные итоги встречи, договорённости и следующие шаги…"
              className={INPUT + " min-h-24"}
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
            />
          </label>
          <label className="block space-y-1 text-xs font-medium">
            Транскрипт (полный текст разговора)
            <textarea
              rows={6}
              maxLength={150000}
              placeholder="Вставьте расшифровку звонка…"
              className={INPUT + " min-h-32 font-mono text-xs"}
              value={form.transcript}
              onChange={(e) => setForm({ ...form, transcript: e.target.value })}
            />
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setFormOpen(false)}>
              Отмена
            </Button>
            <Button type="submit" disabled={saving || !form.title.trim()}>
              {saving ? "Сохраняем…" : "Сохранить запись"}
            </Button>
          </div>
        </form>
      )}

      <div className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
        {/* Список записей */}
        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Поиск по названию, участникам, дате…"
              className={INPUT + " pl-8"}
            />
          </div>

          {!filtered.length ? (
            <div className="rounded-lg border border-dashed p-5 text-center text-sm text-muted-foreground">
              <Mic className="mx-auto mb-2 size-6 opacity-50" />
              <p>Записей пока нет.</p>
              <p className="mt-1 text-xs">
                Нажмите «Добавить запись», чтобы перенести сегодняшнюю планёрку, или включите запись в плагине NikitOS.
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {filtered.map((c) => {
                const active = c.id === selectedId;
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(c.id)}
                      className={`w-full rounded-lg border p-3 text-left transition-colors ${
                        active ? "border-brand bg-accent/50" : "border-border bg-card hover:bg-muted/40"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-medium leading-snug">{c.title}</span>
                        <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                          {SOURCE_LABELS[c.source] ?? c.source}
                        </span>
                      </div>
                      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                        <span>{formatDateRu(c.call_date)}</span>
                        {c.duration_sec ? <span>· {formatDuration(c.duration_sec)}</span> : null}
                        {c.tasks && c.tasks.length > 0 ? <span>· {c.tasks.length} зад.</span> : null}
                      </p>
                      {c.summary && <p className="mt-1.5 line-clamp-2 text-xs text-muted-foreground">{c.summary}</p>}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Карточка выбранной записи */}
        <div className="min-w-0">
          {!selectedId ? (
            <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
              Выберите запись слева, чтобы открыть саммари, задачи и транскрипт.
            </div>
          ) : detailLoading || !detail ? (
            <Loading />
          ) : (
            <article className="space-y-5 rounded-lg border bg-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
                <div className="space-y-1">
                  <h3 className="text-lg font-semibold">{detail.call.title}</h3>
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span>{formatDateRu(detail.call.call_date)}</span>
                    {detail.call.duration_sec ? <span>{formatDuration(detail.call.duration_sec)}</span> : null}
                    <span>{SOURCE_LABELS[detail.call.source] ?? detail.call.source}</span>
                    {detail.call.participants && (
                      <span className="inline-flex items-center gap-1">
                        <Users className="size-3.5" />
                        {detail.call.participants}
                      </span>
                    )}
                    {detail.call.client_name && (
                      <a href={`#studio/client/${detail.call.client_id}`} className="underline hover:text-foreground">
                        {detail.call.client_name}
                      </a>
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {detail.call.recording_url && (
                    <a
                      href={detail.call.recording_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium hover:bg-accent"
                    >
                      <ExternalLink className="size-3.5" />
                      Открыть запись
                    </a>
                  )}
                  {detail.call.is_meeting && (
                    <a
                      href="#studio/calendar"
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium hover:bg-accent"
                    >
                      <Calendar className="size-3.5" />
                      Календарь
                    </a>
                  )}
                  <Button size="sm" variant="outline" onClick={() => openEditForm(detail.call)}>
                    Изменить
                  </Button>
                  {admin && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() => void deleteCall(detail.call)}
                      aria-label="Удалить запись"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  )}
                </div>
              </div>

              {/* Саммари */}
              <div className="space-y-1.5">
                <h4 className="text-sm font-semibold">Саммари и решения</h4>
                {detail.call.summary ? (
                  <p className="whitespace-pre-wrap text-sm leading-relaxed">{detail.call.summary}</p>
                ) : (
                  <p className="text-sm text-muted-foreground">Саммари ещё не заполнено.</p>
                )}
              </div>

              {/* Повестка этой планёрки из календаря */}
              {detail.agenda_notes.length > 0 && (
                <div className="space-y-2 border-t pt-4">
                  <h4 className="text-sm font-semibold">Повестка из календаря</h4>
                  {detail.agenda_notes.map((n) => (
                    <div key={n.id} className="border-l-2 border-brand pl-3 text-sm">
                      <p className="text-xs text-muted-foreground">{staffName(n.author)}</p>
                      <p className="whitespace-pre-wrap">{n.body}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Задачи со звонка */}
              <div className="space-y-3 border-t pt-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold">Задачи со звонка ({detail.tasks.length})</h4>
                  <a href="#studio/tasks" className="text-xs text-muted-foreground underline hover:text-foreground">
                    Все задачи Студии
                  </a>
                </div>
                {detail.tasks.length > 0 ? (
                  <ul className="divide-y rounded-md border">
                    {detail.tasks.map((t) => (
                      <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                        <div className="min-w-0">
                          <p className="font-medium">{t.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {staffName(t.owner_id)} · до {formatDateRu(t.due)} · {t.client}
                          </p>
                        </div>
                        <span className="rounded bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                          {STATUS_LABELS[t.status] ?? t.status}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-muted-foreground">Задач по этому звонку пока нет.</p>
                )}

                <form onSubmit={submitTask} className="grid gap-2 rounded-md bg-muted/30 p-3 sm:grid-cols-[minmax(0,1fr)_150px_140px_auto]">
                  <input
                    required
                    maxLength={160}
                    placeholder="Новая задача со звонка…"
                    className={INPUT}
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                  />
                  <select
                    aria-label="Ответственный"
                    className={INPUT}
                    value={taskOwner}
                    onChange={(e) => setTaskOwner(Number(e.target.value))}
                  >
                    {staff.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <input
                    required
                    type="date"
                    aria-label="Срок"
                    className={INPUT}
                    value={taskDue}
                    onChange={(e) => setTaskDue(e.target.value)}
                  />
                  <Button type="submit" size="sm" disabled={taskSaving || !taskTitle.trim()}>
                    Добавить
                  </Button>
                </form>
                {taskError && (
                  <p role="alert" className="text-xs text-destructive">
                    {taskError}
                  </p>
                )}
              </div>

              {/* Транскрипт */}
              <div className="space-y-2 border-t pt-4">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="inline-flex items-center gap-1.5 text-sm font-semibold">
                    <FileText className="size-4 text-muted-foreground" />
                    Транскрипт
                  </h4>
                  {detail.call.transcript && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 gap-1 px-2 text-xs"
                      onClick={() => void copyTranscript(detail.call.transcript ?? "")}
                    >
                      {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                      {copied ? "Скопировано" : "Скопировать"}
                    </Button>
                  )}
                </div>
                {detail.call.transcript ? (
                  <details>
                    <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">
                      Показать полный текст ({detail.call.transcript.length.toLocaleString("ru-RU")} симв.)
                    </summary>
                    <pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap rounded-md border bg-muted/20 p-3 font-sans text-xs leading-relaxed">
                      {detail.call.transcript}
                    </pre>
                  </details>
                ) : (
                  <p className="text-xs text-muted-foreground">Транскрипт не загружен.</p>
                )}
              </div>
            </article>
          )}
        </div>
      </div>
    </section>
  );
}
