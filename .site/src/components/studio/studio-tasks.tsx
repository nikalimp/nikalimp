"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { studioGet, studioPost, type StaffMember } from "@/lib/studio";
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
  today: string;
};
const labels: Record<string, string> = {
  open: "К выполнению",
  doing: "В работе",
  waiting: "Ждём ответа",
  done: "Готово",
  reviewed: "Проверен",
  sent: "Отправлен",
};
const closed = (t: Work) => ["done", "sent"].includes(t.status);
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
  const [data, set] = useState<Data>(),
    [error, fail] = useState<unknown>(),
    [edit, open] = useState<Work>();
  const [client, choose] = useState(Number(params.client) || 0),
    [owner, assign] = useState(0),
    [mode, filter] = useState(params.mode === "done" ? "done" : params.mode === "reports" ? "reports" : "open");
  const load = useCallback(() => {
    fail(null);
    studioGet<Data>("tasks").then(set).catch(fail);
  }, []);
  useEffect(load, [load]);
  useEffect(() => {
    if (params.task) open(data?.tasks.find((t) => t.id === Number(params.task)));
  }, [params.task, data]);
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
  const overdue = (t: Work) => !closed(t) && t.due < data.today;
  const sections = [
    ["open", "Открытые", tasks.filter((t) => !closed(t))],
    ["late", "Просрочены", tasks.filter(overdue)],
    ["reports", "Отчёты", tasks.filter((t) => t.report_date)],
    ["done", "Завершены", tasks.filter(closed)],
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
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">Задачи команды</h2>
        <Button
          disabled={!data.clients.length}
          onClick={() =>
            open({
              client_id: client || data.clients[0].id,
              deal_id: deal || null,
              owner_id: owner || userId,
              title: "",
              description: "",
              due: data.today,
              status: "open",
            })
          }
        >
          Новая задача
        </Button>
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
        const c = data.clients.find((c) => c.id === t.client_id);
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
              <span>{labels[t.status]}</span>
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
      {edit && (
        <TaskEditor
          initial={edit}
          data={data}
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
  staff,
  close,
  saved,
}: {
  initial: Work;
  data: Data;
  staff: StaffMember[];
  close: () => void;
  saved: () => void;
}) {
  const [t, set] = useState(initial),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [copied, copy] = useState(false);
  const patch = (x: Partial<Work>) => {
    set({ ...t, ...x });
    copy(false);
  };
  const report = !!t.report_date,
    locked = initial.status === "sent",
    sending = t.status === "sent" && !locked;
  useUnsavedWarning(initial !== t);
  const deals = data.deals.filter((d) => d.client_id === t.client_id);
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
              {(report
                ? [
                    "open",
                    "doing",
                    "reviewed",
                    ...(["reviewed", "sent"].includes(initial.status)
                      ? ["sent"]
                      : []),
                  ]
                : ["open", "doing", "waiting", "done"]
              ).map((k) => (
                <option key={k} value={k}>
                  {labels[k]}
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
