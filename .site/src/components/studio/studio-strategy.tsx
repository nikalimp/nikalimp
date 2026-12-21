"use client";

import { useCallback, useEffect, useState } from "react";
import { studioGet, type StaffMember } from "@/lib/studio";
import { ErrorState, Loading } from "./studio-shared";

type Task = { id: number; title: string; due: string; owner_id: number | null; status: string };
type Plan = {
  focus: string;
  period: string;
  sections: { title: string; items: string[] }[];
  phases: { title: string; period: string; outcome: string; tasks: (Task | null)[] }[];
};
const labels: Record<string, string> = {
  open: "К выполнению", doing: "В работе", waiting: "Ждём", done: "Готово",
  reviewed: "Проверено", sent: "Отправлено",
};
const done = (t: Task | null) => t?.status === "done" || t?.status === "sent";

export function StudioStrategy({ staff }: { staff: StaffMember[] }) {
  const [plan, setPlan] = useState<Plan>();
  const [error, fail] = useState<unknown>();
  const load = useCallback(() => {
    fail(null);
    studioGet<Plan>("strategy").then(setPlan).catch(fail);
  }, []);
  useEffect(load, [load]);
  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!plan) return <Loading />;
  const all = plan.phases.flatMap((p) => p.tasks);
  return (
    <section className="space-y-6">
      <h2 className="max-w-3xl text-xl font-semibold leading-snug">{plan.focus}</h2>
      <div className="divide-y border-y">
        {plan.sections.map((section) => (
          <details key={section.title}>
            <summary className="cursor-pointer py-3 font-medium">{section.title}</summary>
            <ol className="max-w-3xl list-decimal space-y-2 pb-5 pl-6 text-sm leading-relaxed marker:text-muted-foreground">
              {section.items.map((line) => <li key={line}>{line}</li>)}
            </ol>
          </details>
        ))}
      </div>
      <div className="space-y-2">
        <h3 className="text-lg font-semibold">План на 90 дней</h3>
        <p className="text-sm text-muted-foreground">{plan.period} · Выполнено {all.filter(done).length} из {all.length}</p>
        <progress className="block h-2 w-full accent-brand" aria-label="Выполнение плана" max={all.length} value={all.filter(done).length} />
      </div>
      {plan.phases.map((phase, index) => (
        <details key={phase.title} open={index === 0} className="rounded-xl border px-4">
          <summary className="cursor-pointer py-4 font-medium">
            {phase.title}
            <span className="ml-2 text-sm font-normal text-muted-foreground">{phase.period} · {phase.tasks.filter(done).length}/{phase.tasks.length}</span>
            <span className="mt-1 block text-sm font-normal">{phase.outcome}</span>
          </summary>
          <ul className="divide-y border-t">
            {phase.tasks.map((t, i) => t ? (
              <li key={t.id}>
                <a className="flex flex-wrap items-center justify-between gap-1 py-3 text-sm hover:underline" href={`#studio/tasks?task=${t.id}&mode=${done(t) ? "done" : "open"}`}>
                  <span className="min-w-0 break-words">{t.title}</span>
                  <span className="text-xs text-muted-foreground">
                    {labels[t.status]} · {staff.find((s) => s.id === t.owner_id)?.name ?? "Без назначения"} · {t.due.split("-").reverse().join(".")}
                  </span>
                </a>
              </li>
            ) : <li key={i} className="py-3 text-sm">Задача недоступна</li>)}
          </ul>
        </details>
      ))}
    </section>
  );
}
