"use client";

import { useCallback, useEffect, useMemo, useState, type DragEvent } from "react";
import { KanbanSquare, List, Plus, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { studioGet, studioPost, type StaffMember, type TaskStatus } from "@/lib/studio";
import {
  ErrorState,
  INPUT,
  Loading,
  Modal,
  useUnsavedWarning,
} from "./studio-shared";

type Work = {
  id?: number;
  version?: number;
  client_id: number;
  deal_id: number | null;
  owner_id: number | null;
  title: string;
  description: string;
  due: string;
  status: string;
  report_date?: string | null;
  channel?: string | null;
  sent_at?: string | null;
  sent_by?: number | null;
};
type Data = {
  clients: {
    id: number;
    name: string;
    project: string | null;
    stage: string | null;
    weekly: boolean;
  }[];
  deals: { id: number; title: string; client_id: number }[];
  tasks: Work[];
  statuses?: TaskStatus[];
  today: string;
};

const FALLBACK_LABELS: Record<string, string> = {
  open: "К выполнению",
  doing: "В работе",
  waiting: "Ждём ответа",
  done: "Готово",
  reviewed: "Проверен",
  sent: "Отправлен",
};

const DEFAULT_STATUSES: TaskStatus[] = [
  { id: 1, code: "open", title: "К выполнению", kind: "open", position: 0, archived_at: null, updated_at: "" },
  { id: 2, code: "doing", title: "В работе", kind: "open", position: 1, archived_at: null, updated_at: "" },
  { id: 3, code: "waiting", title: "Ждём ответа", kind: "open", position: 2, archived_at: null, updated_at: "" },
  { id: 4, code: "done", title: "Готово", kind: "closed", position: 3, archived_at: null, updated_at: "" },
];

const VIEW_KEY = "studio.tasks.view";
const date = (d: string) => d.split("-").reverse().join(".");

export function StudioTasks({
  staff,
  userId,
  params,
}: {
  staff: StaffMember[];
  userId: number;
  params: Record<string, string>;
}) {
  const [data, set] = useState<Data>();
  const [error, fail] = useState<unknown>();
  const [moveError, setMoveError] = useState<string>("");
  const [edit, open] = useState<Work>();
  const [client, choose] = useState(Number(params.client) || 0);
  const [owner, assign] = useState(0);
  const [mode, filter] = useState(params.mode === "done" ? "done" : params.mode === "reports" ? "reports" : "open");
  const [view, setView] = useState<"kanban" | "list">(() => {
    if (params.mode === "reports" || params.mode === "done") return "list";
    try {
      const saved = window.localStorage.getItem(VIEW_KEY);
      if (saved === "list" || saved === "kanban") return saved;
    } catch {
      // хранилище недоступно
    }
    return "kanban";
  });
  const [dragId, setDragId] = useState<number | null>(null);
  const [dropCol, setDropCol] = useState<string | null>(null);

  const changeView = (next: "kanban" | "list") => {
    setView(next);
    try {
      window.localStorage.setItem(VIEW_KEY, next);
    } catch {
      // хранилище недоступно
    }
  };
  const load = useCallback(() => {
    fail(null);
    studioGet<Data>("tasks").then(set).catch(fail);
  }, []);
  useEffect(load, [load]);
  useEffect(() => {
    if (params.task) open(data?.tasks.find((t) => t.id === Number(params.task)));
  }, [params.task, data]);

  const statuses = useMemo(
    () => (data?.statuses?.length ? data.statuses : DEFAULT_STATUSES),
    [data?.statuses],
  );
  const activeStatuses = useMemo(
    () => statuses.filter((s) => !s.archived_at).sort((a, b) => a.position - b.position || a.id - b.id),
    [statuses],
  );
  const closedCodes = useMemo(
    () => new Set<string>(["done", "sent", ...statuses.filter((s) => s.kind === "closed").map((s) => s.code)]),
    [statuses],
  );
  const statusLabel = useCallback(
    (code: string) => statuses.find((s) => s.code === code)?.title ?? FALLBACK_LABELS[code] ?? code,
    [statuses],
  );
  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!data) return <Loading />;

  const deal = Number(params.deal) || 0;
  const tasks = data.tasks.filter(
    (t) =>
      (!client || t.client_id === client) &&
      (!deal || t.deal_id === deal) &&
      (!owner || t.owner_id === owner),
  );
  const name = (id?: number | null) =>
    staff.find((s) => s.id === id)?.name ??
    (id ? "Бывший сотрудник" : "Назначьте сотрудника");
  const isClosed = (t: Work) => closedCodes.has(t.status);
  const overdue = (t: Work) => !isClosed(t) && t.due < data.today;

  const sections = [
    ["open", "Открытые", tasks.filter((t) => !isClosed(t))],
    ["late", "Просрочены", tasks.filter(overdue)],
    ["reports", "Отчёты", tasks.filter((t) => t.report_date)],
    ["done", "Завершены", tasks.filter(isClosed)],
  ] as const;
  const visible = sections.find((s) => s[0] === mode)![2];

  const week = new Date(data.today + "T00:00:00Z");
  week.setUTCDate(week.getUTCDate() - week.getUTCDay());
  const missing = data.clients.filter(
    (c) =>
      c.weekly &&
      (!client || c.id === client) &&
      !data.tasks.some(
        (t) =>
          t.client_id === c.id &&
          t.report_date === week.toISOString().slice(0, 10),
      ),
  );

  const openNew = (statusCode?: string) => {
    if (!data.clients.length) return;
    open({
      client_id: client || data.clients[0].id,
      deal_id: deal || null,
      owner_id: owner || userId,
      title: "",
      description: "",
      due: data.today,
      status: statusCode || activeStatuses[0]?.code || "open",
    });
  };

  const moveTask = async (task: Work, targetStatus: string) => {
    if (!task.id || task.status === targetStatus || task.report_date) return;
    setMoveError("");
    const prevTasks = data.tasks;
    set({
      ...data,
      tasks: data.tasks.map((t) =>
        t.id === task.id ? { ...t, status: targetStatus, version: (t.version ?? 1) + 1 } : t,
      ),
    });
    try {
      await studioPost("task_move", {
        id: task.id,
        status: targetStatus,
        version: task.version ?? 1,
      });
      load();
    } catch (e) {
      set({ ...data, tasks: prevTasks });
      setMoveError(e instanceof Error ? e.message : "Не удалось перенести задачу");
      load();
    }
  };

  const kanbanTasks = tasks.filter((t) => !t.report_date);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-semibold">Задачи команды</h2>
          <div className="inline-flex rounded-md border bg-muted/40 p-0.5" role="group" aria-label="Вид задач">
            <button
              type="button"
              aria-pressed={view === "kanban"}
              onClick={() => changeView("kanban")}
              className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                view === "kanban" ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <KanbanSquare className="size-3.5" aria-hidden="true" />
              Канбан
            </button>
            <button
              type="button"
              aria-pressed={view === "list"}
              onClick={() => changeView("list")}
              className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                view === "list" ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <List className="size-3.5" aria-hidden="true" />
              Список
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="#studio/task-statuses"
            className="inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <Settings2 className="size-3.5" aria-hidden="true" />
            Статусы
          </a>
          <Button disabled={!data.clients.length} onClick={() => openNew()}>
            Новая задача
          </Button>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <select
          className={INPUT}
          aria-label="Клиент и проект"
          disabled={!!deal}
          value={client}
          onChange={(e) => choose(+e.target.value)}
        >
          <option value={0}>Все проекты</option>
          {data.clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} {c.project}
            </option>
          ))}
        </select>
        <select
          className={INPUT}
          aria-label="Ответственный"
          value={owner}
          onChange={(e) => assign(+e.target.value)}
        >
          <option value={0}>Вся команда</option>
          {staff.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
              {s.id === userId ? " (я)" : ""}
            </option>
          ))}
        </select>
      </div>

      {deal > 0 && (
        <a className="text-sm text-brand" href="#studio/tasks">
          Снять фильтр по сделке №{deal}
        </a>
      )}

      {moveError && (
        <p role="alert" className="text-sm text-destructive">
          {moveError}
        </p>
      )}

      {view === "kanban" ? (
        <div className="space-y-3">
          <div className="flex gap-3 overflow-x-auto pb-2">
            {activeStatuses.map((col) => {
              const colTasks = kanbanTasks.filter((t) => t.status === col.code);
              const isOver = dropCol === col.code;
              return (
                <div
                  key={col.id}
                  onDragOver={(e: DragEvent) => {
                    e.preventDefault();
                    if (dropCol !== col.code) setDropCol(col.code);
                  }}
                  onDragLeave={() => {
                    if (dropCol === col.code) setDropCol(null);
                  }}
                  onDrop={(e: DragEvent) => {
                    e.preventDefault();
                    setDropCol(null);
                    const idStr = e.dataTransfer.getData("text/plain") || (dragId ? String(dragId) : "");
                    const task = kanbanTasks.find((t) => String(t.id) === idStr);
                    setDragId(null);
                    if (task) void moveTask(task, col.code);
                  }}
                  className={`flex w-72 shrink-0 flex-col rounded-xl border bg-muted/25 p-2.5 transition-colors ${
                    isOver ? "border-brand bg-accent/40" : "border-border"
                  }`}
                >
                  <div className="mb-2 flex items-center justify-between gap-2 px-1">
                    <h3 className="truncate text-sm font-semibold">
                      {col.title}{" "}
                      <span className="font-normal tabular-nums text-muted-foreground">
                        · {colTasks.length}
                      </span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => openNew(col.code)}
                      disabled={!data.clients.length}
                      aria-label={`Добавить задачу в «${col.title}»`}
                      className="inline-flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-40"
                    >
                      <Plus className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="flex flex-1 flex-col gap-2">
                    {!colTasks.length ? (
                      <p className="rounded-lg border border-dashed py-6 text-center text-xs text-muted-foreground">
                        Перетащите задачу сюда
                      </p>
                    ) : (
                      colTasks.map((t) => {
                        const c = data.clients.find((x) => x.id === t.client_id);
                        return (
                          <article
                            key={t.id}
                            draggable
                            onDragStart={(e: DragEvent) => {
                              setDragId(t.id ?? null);
                              e.dataTransfer.setData("text/plain", String(t.id ?? ""));
                              e.dataTransfer.effectAllowed = "move";
                            }}
                            onDragEnd={() => {
                              setDragId(null);
                              setDropCol(null);
                            }}
                            className="cursor-grab space-y-1.5 rounded-lg border bg-card p-3 text-sm shadow-xs transition-shadow hover:shadow-sm active:cursor-grabbing"
                          >
                            <button
                              type="button"
                              onClick={() => open(t)}
                              className="block break-words text-left font-medium leading-snug hover:underline"
                            >
                              {t.title}
                            </button>
                            {t.description && (
                              <p className="line-clamp-2 text-xs text-muted-foreground">
                                {t.description}
                              </p>
                            )}
                            <div className="flex flex-wrap items-center justify-between gap-1 pt-1 text-xs text-muted-foreground">
                              <span className="truncate">{name(t.owner_id)}</span>
                              <span className={overdue(t) ? "font-medium text-red-600" : ""}>
                                {date(t.due)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                              <a
                                className="truncate text-brand hover:underline"
                                href={"#studio/client/" + t.client_id}
                              >
                                {c?.name}
                              </a>
                              <select
                                aria-label={`Статус задачи «${t.title}»`}
                                className="h-6 rounded border bg-background px-1 text-[11px] text-muted-foreground"
                                value={t.status}
                                onChange={(e) => void moveTask(t, e.target.value)}
                              >
                                {activeStatuses.map((s) => (
                                  <option key={s.id} value={s.code}>
                                    {s.title}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </article>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          {tasks.some((t) => t.report_date) && (
            <p className="text-xs text-muted-foreground">
              Еженедельные отчёты клиентам ({tasks.filter((t) => t.report_date).length}) доступны в режиме{" "}
              <button
                type="button"
                className="underline hover:text-foreground"
                onClick={() => {
                  filter("reports");
                  changeView("list");
                }}
              >
                «Список → Отчёты»
              </button>
              .
            </p>
          )}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {sections.map(([key, text, rows]) => (
              <Button
                key={key}
                size="sm"
                variant={mode === key ? "default" : "outline"}
                aria-pressed={mode === key}
                onClick={() => filter(key)}
              >
                {text} · {rows.length}
              </Button>
            ))}
          </div>
          {mode === "reports" && (
            <div className="space-y-2 text-sm text-muted-foreground">
              <p>
                Проверьте цифры и добавьте следующий шаг. Скопируйте текст и
                отправьте его клиенту. Затем укажите канал и подтвердите отправку.
              </p>
              {missing.map((c) => (
                <p key={c.id}>
                  Нет отчёта за {date(week.toISOString().slice(0, 10))} · {c.name}
                </p>
              ))}
            </div>
          )}
          {!visible.length && (
            <p className="rounded-xl border p-5 text-sm">
              {!data.clients.length
                ? "Сначала добавьте клиента."
                : "В этом списке пока нет задач."}
            </p>
          )}
          {visible.map((t) => {
            const c = data.clients.find((x) => x.id === t.client_id);
            return (
              <article
                className="space-y-2 rounded-xl border bg-card p-4"
                key={t.id}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <button
                    className="break-words text-left font-medium hover:underline"
                    onClick={() => open(t)}
                  >
                    {t.title}
                  </button>
                  <span
                    className={
                      overdue(t)
                        ? "text-sm text-red-600"
                        : "text-sm text-muted-foreground"
                    }
                  >
                    {overdue(t) ? "Просрочено · " : ""}
                    {date(t.due)}
                  </span>
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
                  <a
                    className="text-brand hover:underline"
                    href={"#studio/client/" + t.client_id}
                  >
                    {c?.name} {c?.project}
                  </a>
                  {t.deal_id && (
                    <a
                      className="hover:underline"
                      href={"#studio/deal/" + t.deal_id}
                    >
                      Сделка №{t.deal_id}
                    </a>
                  )}
                  <span>{name(t.owner_id)}</span>
                  <span>{statusLabel(t.status)}</span>
                </div>
                <p className="line-clamp-2 whitespace-pre-line break-words text-sm text-muted-foreground">
                  {t.description}
                </p>
                {t.sent_at && (
                  <p className="text-xs">
                    {name(t.sent_by)} · {t.channel} ·{" "}
                    {new Date(t.sent_at).toLocaleString("ru-RU")}
                  </p>
                )}
                <Button size="sm" variant="outline" onClick={() => open(t)}>
                  {t.sent_at
                    ? "Открыть"
                    : t.report_date
                      ? "Проверить отчёт"
                      : "Изменить"}
                </Button>
              </article>
            );
          })}
        </>
      )}

      {edit && (
        <TaskEditor
          initial={edit}
          data={data}
          statuses={activeStatuses}
          statusLabel={statusLabel}
          staff={staff}
          close={() => open(undefined)}
          saved={() => {
            if (params.task) window.location.hash = "studio/strategy";
            open(undefined);
            load();
          }}
        />
      )}
    </section>
  );
}

function TaskEditor({
  initial,
  data,
  statuses,
  statusLabel,
  staff,
  close,
  saved,
}: {
  initial: Work;
  data: Data;
  statuses: TaskStatus[];
  statusLabel: (code: string) => string;
  staff: StaffMember[];
  close: () => void;
  saved: () => void;
}) {
  const [t, set] = useState(initial);
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const [copied, copy] = useState(false);
  const patch = (x: Partial<Work>) => {
    set({ ...t, ...x });
    copy(false);
  };
  const report = !!t.report_date;
  const locked = initial.status === "sent";
  const sending = t.status === "sent" && !locked;
  useUnsavedWarning(initial !== t);
  const deals = data.deals.filter((d) => d.client_id === t.client_id);

  const statusOptions = report
    ? [
        "open",
        "doing",
        "reviewed",
        ...(["reviewed", "sent"].includes(initial.status) ? ["sent"] : []),
      ]
    : Array.from(new Set([...statuses.map((s) => s.code), ...(initial.id ? [initial.status] : [])]));

  return (
    <Modal
      open
      title={
        report
          ? "Еженедельный отчёт"
          : t.id
            ? "Задача №" + t.id
            : "Новая задача"
      }
      onOpenChange={(v) => {
        if (!v && !busy) close();
      }}
    >
      <form
        className="space-y-3 text-sm"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || locked) return;
          wait(true);
          fail("");
          try {
            await studioPost("task_save", { ...t });
            saved();
          } catch (e) {
            fail(e instanceof Error ? e.message : "Ошибка сохранения");
            wait(false);
          }
        }}
      >
        <fieldset disabled={busy || locked} className="space-y-3">
          <label className="block">
            Клиент и проект
            <select
              className={INPUT}
              value={t.client_id}
              disabled={!!t.id}
              onChange={(e) =>
                patch({ client_id: +e.target.value, deal_id: null })
              }
            >
              {data.clients.map((c) => (
                <option value={c.id} key={c.id}>
                  {c.name} {c.project} {c.stage}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            Сделка
            <select
              className={INPUT}
              value={t.deal_id || ""}
              onChange={(e) => patch({ deal_id: +e.target.value || null })}
            >
              <option value="">Без сделки</option>
              {deals.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            Название
            <input
              className={INPUT}
              required
              maxLength={160}
              value={t.title}
              onChange={(e) => patch({ title: e.target.value })}
            />
          </label>
          <label className="block">
            {report ? "Текст для клиента" : "Описание и ожидаемый результат"}
            <textarea
              rows={6}
              className={INPUT + " min-h-32"}
              required
              maxLength={6000}
              value={t.description}
              onChange={(e) => patch({ description: e.target.value })}
            />
          </label>
          <div className="grid gap-2 sm:grid-cols-2">
            <label>
              Ответственный
              <select
                required
                className={INPUT}
                value={t.owner_id || ""}
                onChange={(e) => patch({ owner_id: +e.target.value })}
              >
                <option value="">Выберите сотрудника</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Срок по Москве
              <input
                required
                type="date"
                className={INPUT}
                value={t.due}
                onChange={(e) => patch({ due: e.target.value })}
              />
            </label>
          </div>
          <label className="block">
            Статус
            <select
              className={INPUT}
              value={t.status}
              onChange={(e) => patch({ status: e.target.value })}
            >
              {statusOptions.map((k) => (
                <option key={k} value={k}>
                  {statusLabel(k)}
                </option>
              ))}
            </select>
          </label>
          {t.status === "sent" && (
            <label className="block">
              Канал отправки
              <input
                required
                maxLength={80}
                className={INPUT}
                value={t.channel || ""}
                onChange={(e) => patch({ channel: e.target.value })}
              />
            </label>
          )}
        </fieldset>
        {error && <p role="alert">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          {report &&
            initial.status === "reviewed" &&
            initial.description === t.description && (
              <Button
                variant="outline"
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(t.description);
                    copy(true);
                  } catch {
                    fail("Скопируйте текст вручную");
                  }
                }}
              >
                {copied ? "Скопировано" : "Скопировать текст"}
              </Button>
            )}
          <Button
            type="button"
            variant="outline"
            onClick={close}
            disabled={busy}
          >
            Закрыть
          </Button>
          {!locked && (
            <Button type="submit" disabled={busy}>
              {sending ? "Подтвердить отправку" : "Сохранить"}
            </Button>
          )}
        </div>
      </form>
    </Modal>
  );
}
