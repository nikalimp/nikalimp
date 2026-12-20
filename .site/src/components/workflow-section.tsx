"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Code2, Compass, TrendingUp } from "lucide-react";
import { agentCount, officeFloors } from "@/lib/office";
import { cn } from "@/lib/utils";

const ORDERED = [...officeFloors].reverse(); // 01 Стратегия → 02 Разработка → 03 Продвижение

const STAGE_ICONS = [Compass, Code2, TrendingUp];

export function WorkflowSection() {
  const [idx, setIdx] = useState(0);
  const floor = ORDERED[idx] ?? ORDERED[0];

  return (
    <div className="space-y-6">
      <div className="grid gap-3 md:grid-cols-3" role="tablist" aria-label="Этапы работы студии">
        {ORDERED.map((f, i) => {
          const Icon = STAGE_ICONS[i] ?? Compass;
          const active = i === idx;
          return (
            <button
              key={f.number}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setIdx(i)}
              className={cn(
                "flex flex-col items-start rounded-xl border p-5 text-left transition-colors",
                active ? "border-brand bg-background shadow-sm" : "bg-background/60 hover:bg-background",
              )}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="inline-flex size-9 items-center justify-center rounded-lg bg-brand-bg text-brand">
                  <Icon className="size-4" />
                </span>
                <span className="font-mono text-xs text-muted-foreground">
                  {f.number} · {f.employees.length} агентов
                </span>
              </div>
              <p className="mt-3 text-base font-semibold text-foreground">{f.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{f.zone}</p>
            </button>
          );
        })}
      </div>

      <div className="rounded-xl border bg-background p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-brand">
              Этап {floor.number} · {floor.title}
            </p>
            <p className="mt-0.5 text-sm text-muted-foreground">{floor.zone}</p>
          </div>
          <Link href="/agents/" className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline">
            Интерактивный офис и все {agentCount} агентов <ArrowRight className="size-3.5" />
          </Link>
        </div>

        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {floor.employees.map((emp) => (
            <li key={emp.id}>
              <Link
                href={`/agents/${emp.id}/`}
                className="group flex h-full flex-col justify-between rounded-xl border bg-card p-4 transition-colors hover:border-brand/50 hover:bg-accent/40"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold group-hover:text-brand">{emp.name}</p>
                    <ArrowRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-brand" />
                  </div>
                  <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">{emp.tool}</p>
                  <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">{emp.about ?? emp.speech}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
