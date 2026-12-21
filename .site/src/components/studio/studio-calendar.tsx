"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { studioGet, studioPost, type StaffMember } from "@/lib/studio";
import { ErrorState, Loading, INPUT } from "./studio-shared";

type Busy = {
  at: number;
  from: number;
  to: number;
  people: ([number, number][] | null)[];
};
type Agenda = {
  meeting: string;
  today: string;
  busy: Busy | null;
  statuses: string[];
  notes: { id: number; author: number; body: string; created_at: string }[];
  tasks: {
    id: number;
    title: string;
    client: string;
    client_id: number;
    due: string;
    owner_id: number | null;
  }[];
  calls?: {
    id: number;
    title: string;
    duration_sec: number | null;
    source: string;
    recording_url: string | null;
    summary: string;
    task_count: number;
  }[];
};
const labels = {
  open: "К выполнению",
  doing: "В работе",
  waiting: "Ждём ответа",
  reviewed: "Проверенные отчёты",
};
const day = (date: string, n: number) =>
  new Date(Date.parse(date + "T00:00:00Z") + n * 86400000)
    .toISOString()
    .slice(0, 10);
const dateLabel = (date: string) =>
  new Date(date + "T12:00:00Z").toLocaleDateString("ru-RU", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "Europe/Moscow",
  });
const time = (seconds: number) =>
  new Date(seconds * 1000).toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Moscow",
  });
const minute = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, "0") +
  ":" +
  String(n % 60).padStart(2, "0");

function intervals(b: Busy | null, person: number, date: string) {
  const start = Date.parse(date + "T00:00:00+03:00") / 1000;
  const end = start + 86400;
  const ranges = b?.people[person];
  if (!b || start < b.from || end > b.to || !ranges) return null;
  const result: string[] = [];
  for (const [a, z] of ranges) {
    if (z <= start || a >= end) continue;
    result.push(
      minute(Math.floor((Math.max(a, start) - start) / 60)) +
        "–" +
        minute(Math.ceil((Math.min(z, end) - start) / 60)),
    );
  }
  return result;
}

export function StudioCalendar({
  admin,
  staff,
}: {
  admin: boolean;
  staff: StaffMember[];
}) {
  const [data, set] = useState<Agenda>(),
    [error, fail] = useState<unknown>(),
    [pending, wait] = useState(false);
  const [drafts, draft] = useState<Record<string, string>>({});
  const [rules, change] = useState<string[]>([]);
  const seq = useRef(0);
  const load = useCallback(async (meeting?: string) => {
    const id = ++seq.current;
    wait(true);
    fail(null);
    try {
      const res = await studioGet<Agenda>("calendar", { meeting });
      if (id === seq.current) {
        set(res);
        change(res.statuses);
      }
    } catch (e) {
      if (id === seq.current) fail(e);
    } finally {
      if (id === seq.current) wait(false);
    }
  }, []);
  useEffect(() => {
    void load();
    return () => {
      seq.current++;
    };
  }, [load]);
  if (!data)
    return error ? (
      <ErrorState error={error} onRetry={() => void load()} />
    ) : (
      <Loading />
    );
  const { meeting, today, busy } = data;
  const monday = day(
    meeting,
    new Date(meeting + "T12:00:00Z").getUTCDay() === 1 ? 0 : -4,
  );
  const name = (id: number | null) =>
    staff.find((s) => s.id === id)?.name ??
    (id ? "Сотрудник" : "Без ответственного");
  const text = drafts[meeting] ?? "";
  async function save(action: "agenda_add" | "agenda_rules") {
    wait(true);
    fail(null);
    try {
      await studioPost(
        action,
        action === "agenda_add"
          ? { meeting, body: text.trim() }
          : { statuses: rules },
      );
      if (action === "agenda_add") draft((old) => ({ ...old, [meeting]: "" }));
      await load(meeting);
    } catch (e) {
      fail(e);
      wait(false);
    }
  }
  return (
    <section className="space-y-5" aria-busy={pending}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Календарь</h2>
          <p className="text-sm text-muted-foreground">
            Время московское ·{" "}
            {busy
              ? "Обновлено в " + time(busy.at)
              : "Нет свежих данных о занятости"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={pending || monday <= "2026-12-21"}
            onClick={() => load(day(monday, -7))}
          >
            Назад
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() => load()}
          >
            Ближайшая планёрка
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() => load(day(monday, 7))}
          >
            Вперёд
          </Button>
        </div>
      </div>
      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/50">
            <tr>
              {["Дата", "Ник · занят", "Алёна · занята", "Планёрка"].map(
                (t) => (
                  <th className="p-3 font-medium" key={t}>
                    {t}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 7 }, (_, i) => {
              const date = day(monday, i);
              return (
                <tr
                  key={date}
                  className={
                    date === meeting ? "border-t bg-brand-bg" : "border-t"
                  }
                >
                  <th scope="row" className="p-3 font-medium whitespace-nowrap">
                    {dateLabel(date)}
                    {date === today && (
                      <span className="block text-xs text-brand">Сегодня</span>
                    )}
                  </th>
                  {[0, 1].map((person) => {
                    const slots = intervals(busy, person, date);
                    return (
                      <td className="p-3 tabular-nums" key={person}>
                        {!slots ? (
                          <span className="text-muted-foreground">
                            {busy && busy.people[person] === null
                              ? "Нет доступа"
                              : "Нет данных"}
                          </span>
                        ) : slots.length ? (
                          slots.map((slot, k) => (
                            <span className="block whitespace-nowrap" key={k}>
                              {slot}
                            </span>
                          ))
                        ) : (
                          "Свободно"
                        )}
                      </td>
                    );
                  })}
                  <td className="p-3">
                    {i === 0 || i === 4 ? (
                      <button
                        type="button"
                        disabled={pending}
                        aria-label={"Повестка, " + dateLabel(date)}
                        aria-pressed={meeting === date}
                        onClick={() => load(date)}
                        className="font-medium whitespace-nowrap text-brand underline underline-offset-4"
                      >
                        11:00–12:00
                      </button>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-lg font-semibold">
          Повестка · {dateLabel(meeting)} · 11:00–12:00
        </h3>
        <Button
          size="sm"
          variant="outline"
          disabled={pending}
          onClick={() => load(meeting)}
        >
          Обновить
        </Button>
      </div>
      {error != null && (
        <p role="alert" className="text-destructive">
          {error instanceof Error
            ? error.message
            : "Не удалось обновить повестку"}
        </p>
      )}
      {data.notes.map((n) => (
        <article className="border-l-2 border-brand pl-3" key={n.id}>
          <p className="text-xs text-muted-foreground">
            {name(n.author)} ·{" "}
            {new Date(n.created_at).toLocaleString("ru-RU", {
              timeZone: "Europe/Moscow",
            })}
          </p>
          <p className="break-words whitespace-pre-wrap">{n.body}</p>
        </article>
      ))}
      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!pending && text.trim()) void save("agenda_add");
        }}
      >
        <label htmlFor="agenda-comment" className="text-sm font-medium">
          Что обсудить на звонке?
        </label>
        <textarea
          id="agenda-comment"
          className={INPUT + " min-h-20"}
          value={text}
          disabled={pending}
          maxLength={2000}
          onChange={(e) => draft({ ...drafts, [meeting]: e.target.value })}
        />
        <Button type="submit" disabled={!text.trim() || pending}>
          Добавить в повестку
        </Button>
      </form>
      <h3 className="font-semibold">Записи этой встречи</h3>
      {data.calls && data.calls.length > 0 ? (
        <div className="space-y-2">
          {data.calls.map((c) => (
            <div key={c.id} className="rounded-md border bg-card p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <a href={"#studio/calls?id=" + c.id} className="font-medium hover:underline">
                  {c.title}
                </a>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  {c.task_count > 0 && <span>{c.task_count} зад.</span>}
                  {c.recording_url && (
                    <a
                      href={c.recording_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline hover:text-foreground"
                    >
                      Открыть аудио
                    </a>
                  )}
                </div>
              </div>
              {c.summary && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{c.summary}</p>}
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Записей за эту дату пока нет.{" "}
          <a href={"#studio/calls?new=" + meeting} className="underline hover:text-foreground">
            Добавить запись
          </a>
        </p>
      )}
      <h3 className="font-semibold">Задачи к планёрке</h3>
      {meeting < today ? (
        <p>Для прошедших встреч сохраняются комментарии.</p>
      ) : !data.tasks.length ? (
        <p className="text-sm text-muted-foreground">
          {data.statuses.length
            ? "Нет задач по выбранным правилам."
            : "Автоподбор задач выключен."}
        </p>
      ) : (
        data.tasks.map((t) => (
          <a
            className="block border-t py-2 hover:underline"
            key={t.id}
            href={"#studio/tasks?client=" + t.client_id}
          >
            {t.title}
            <span className="block text-xs text-muted-foreground">
              {t.client} · {name(t.owner_id)} · {dateLabel(t.due)}
            </span>
          </a>
        ))
      )}
      {admin && (
        <details>
          <summary className="cursor-pointer font-medium">
            Настроить автоподбор
          </summary>
          <p className="my-3 text-sm">
            В повестку всех предстоящих встреч попадут задачи с выбранными
            статусами и сроком до дня встречи включительно.
          </p>
          <div className="mb-3 flex flex-wrap gap-3">
            {Object.entries(labels).map(([key, label]) => (
              <label key={key} className="flex items-center gap-1 text-sm">
                <input
                  type="checkbox"
                  disabled={pending}
                  checked={rules.includes(key)}
                  onChange={(e) =>
                    change(
                      e.target.checked
                        ? [...rules, key]
                        : rules.filter((k) => k !== key),
                    )
                  }
                />
                {label}
              </label>
            ))}
          </div>
          <Button
            variant="outline"
            disabled={pending || rules.join() === data.statuses.join()}
            onClick={() => save("agenda_rules")}
          >
            Сохранить правила
          </Button>
        </details>
      )}
    </section>
  );
}
