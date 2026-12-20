"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { agentCount, officeFloors, officeHost, type OfficeEmployee, type OfficeFloor } from "@/lib/office";
import { OfficeBuilding } from "./office-building";
import { Eyebrow } from "./container";
import { cn } from "@/lib/utils";

type CastItem = { emp: OfficeEmployee; floor: OfficeFloor | null };

// Ход работ снизу вверх: Никита → 01 Стратегия → 02 Разработка → 03 Продвижение
const ORDERED_FLOORS = [...officeFloors].reverse();
const CAST: CastItem[] = [
  { emp: officeHost, floor: null },
  ...ORDERED_FLOORS.flatMap((floor) => floor.employees.map((emp) => ({ emp, floor }))),
];

export function OfficeShowcase() {
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeId, setActiveId] = useState<string>(officeHost.id);
  const manualUntil = useRef<number>(0);

  const activeIdx = useMemo(() => {
    const i = CAST.findIndex((c) => c.emp.id === activeId);
    return i >= 0 ? i : 0;
  }, [activeId]);
  const active = CAST[activeIdx];

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    const onScroll = () => {
      if (window.innerWidth < 1024) return;
      if (Date.now() < manualUntil.current) return;
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        const el = trackRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const scrollable = el.offsetHeight - window.innerHeight;
        if (scrollable <= 0) return;
        const raw = -rect.top / scrollable;
        if (raw < -0.05 || raw > 1.05) return;
        const clamped = Math.max(0, Math.min(0.9999, raw));
        const idx = Math.floor(clamped * CAST.length);
        const nextId = CAST[idx]?.emp.id;
        if (nextId) setActiveId((cur) => (cur === nextId ? cur : nextId));
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  const pickManual = (id: string) => {
    manualUntil.current = Date.now() + 1800;
    setActiveId(id);
  };

  const step = (dir: -1 | 1) => {
    const nextIdx = (activeIdx + dir + CAST.length) % CAST.length;
    pickManual(CAST[nextIdx].emp.id);
  };

  return (
    <div ref={trackRef} className="relative lg:min-h-[260vh]">
      <div className="grid gap-8 lg:sticky lg:top-20 lg:grid-cols-[0.95fr_1.35fr] lg:items-start">
        {/* Левая колонка: зафиксированный текстовый блок и карточка активного агента */}
        <div className="space-y-6">
          <div>
            <Eyebrow>Архитектура студии</Eyebrow>
            <h2 className="text-3xl font-semibold tracking-tight">Как устроен офис NikAlimp изнутри</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {agentCount} ИИ-агентов работают на трёх этажах — от стратегии до разработки и продвижения. Прокручивайте страницу или нажимайте на сотрудников в здании, чтобы познакомиться с каждым.
            </p>
          </div>

          {/* Навигация по 3 этажам в порядке хода работ */}
          <div className="grid grid-cols-3 gap-2">
            {ORDERED_FLOORS.map((f) => {
              const isCurrent = active.floor?.number === f.number;
              return (
                <button
                  key={f.number}
                  type="button"
                  onClick={() => pickManual(f.employees[0].id)}
                  className={cn(
                    "rounded-lg border px-3 py-2 text-left transition-colors",
                    isCurrent ? "border-brand bg-brand-bg/70 text-foreground" : "bg-background text-muted-foreground hover:bg-accent",
                  )}
                >
                  <p className="font-mono text-[11px]" style={{ color: f.accentHex }}>
                    {f.number} этаж
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-foreground">{f.title}</p>
                </button>
              );
            })}
          </div>

          {/* Карточка текущего агента */}
          <div className="rounded-xl border bg-background p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-mono uppercase tracking-wider text-brand">
                {active.floor ? `${active.floor.number} · ${active.floor.title}` : "Крыша · Основатель"}
              </span>
              <span className="font-mono text-muted-foreground tabular-nums">
                {activeIdx + 1} / {CAST.length}
              </span>
            </div>

            <p className="mt-2 text-lg font-semibold">{active.emp.name}</p>
            <p className="text-xs text-muted-foreground">
              {active.emp.role} · <span className="font-mono">{active.emp.tool}</span>
            </p>

            <p className="mt-3 text-sm leading-relaxed text-foreground/90">{active.emp.speech}</p>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => step(-1)}
                  aria-label="Предыдущий агент"
                  className="inline-flex size-8 items-center justify-center rounded-md border hover:bg-accent"
                >
                  <ArrowLeft className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => step(1)}
                  aria-label="Следующий агент"
                  className="inline-flex size-8 items-center justify-center rounded-md border hover:bg-accent"
                >
                  <ArrowRight className="size-3.5" />
                </button>
              </div>
              {active.emp.id !== officeHost.id && (
                <Link
                  href={active.emp.cta?.href ?? `/agents/${active.emp.id}/`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
                >
                  {active.emp.cta?.label ?? "Подробнее об агенте"} <ArrowRight className="size-3" />
                </Link>
              )}
            </div>
          </div>

          {/* Полоса прогресса по агентам */}
          <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-brand transition-all duration-200"
              style={{ width: `${((activeIdx + 1) / CAST.length) * 100}%` }}
            />
          </div>
        </div>

        {/* Правая колонка: интерактивное здание */}
        <div>
          <OfficeBuilding activeId={activeId} onSelect={pickManual} compact />
        </div>
      </div>
    </div>
  );
}
