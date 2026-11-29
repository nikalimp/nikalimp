"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronDown, Pause, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { hacker, nextTrail, QUEST_GOAL, QUEST_PEEKS, QUEST_WAIT, stopQuest, updateQuest, visitPage } from "@/lib/quest";
import { useQuest } from "@/lib/use-quest";
import { useTypewriter } from "@/lib/use-typewriter";
import { AgentSprite } from "./agent-sprite";
import { LeadForm } from "./lead-form";

const PRIZE = "1 месяц бесплатного администрирования сайта при заказе услуг";

// Что входит в администрирование — по lib/offers.ts и lib/services.ts. at — на какой секунде печатается строка.
const FACTS = [
  { at: 1, text: "Отчёт за месяц: посещаемость, заявки, позиции." },
  { at: 13, text: "Замер упоминаний: что о вас отвечают нейросети." },
  { at: 25, text: "Сигнал, если просел трафик или сломалась выкладка." },
  { at: 37, text: "Новые инструменты сайта — без отдельной сметы." },
  { at: 49, text: "Правки: 2 итерации в год." },
];

function TermLine({ text, fresh }: { text: string; fresh: boolean }) {
  // run фиксируем при появлении строки: перерисовка каждую секунду не запускает печать заново
  const [run] = useState(fresh);
  const [typed] = useTypewriter(text, run);
  return (
    <p>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true"><span className="hq-prompt">$ </span>{text.slice(0, typed)}</span>
    </p>
  );
}

function Countdown({ left }: { left: number }) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const sync = () => setVisible(document.visibilityState === "visible");
    sync();
    document.addEventListener("visibilitychange", sync);
    const t = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      updateQuest((q) => (q.left > 0 ? { ...q, left: q.left - 1 } : q));
    }, 1000);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      window.clearInterval(t);
    };
  }, []);

  const passed = QUEST_WAIT - left;
  return (
    <div>
      <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
        {!visible && <Pause className="size-4" aria-hidden="true" />}
        <span>Готовлю форму на приз. Осталось <span role="timer" aria-live="off" className="font-mono font-semibold tabular-nums text-foreground">{left} с</span></span>
      </p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div className="hq-bar h-full w-full bg-brand" style={{ transform: `scaleX(${passed / QUEST_WAIT})` }} />
      </div>
      <div className="hq-term mt-4" role="log" aria-label="Терминал Хакера: что входит в администрирование">
        <p className="hq-dim" aria-hidden="true">hacker@nikalimp: cat support.txt</p>
        {FACTS.filter((f) => passed >= f.at).map((f) => <TermLine key={f.at} text={f.text} fresh={passed - f.at < 2} />)}
        <p aria-hidden="true"><span className="hq-prompt">$ </span><span className="px-blink">▮</span></p>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Таймер идёт, пока вкладка открыта перед вами.</p>
      <p className="sr-only" role="status">{left === 30 ? "Осталось 30 секунд" : left === 10 ? "Осталось 10 секунд" : ""}</p>
    </div>
  );
}

export default function HackerTracker() {
  const quest = useQuest();
  const pathname = usePathname();
  const [peek, setPeek] = useState("");
  const [open, setOpen] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);
  const ready = quest?.left === 0;

  // Засчитываем страницу; 404 не считается
  useEffect(() => {
    if (!document.querySelector("[data-not-found]")) visitPage(window.location.pathname);
  }, [pathname]);

  // Хакер выглядывает на 3-й, 6-й и 9-й странице — по одному разу
  const count = quest?.visited.length ?? 0;
  const active = quest?.status === "active";
  useEffect(() => {
    if (!active || !QUEST_PEEKS[count]) return;
    updateQuest((q) => {
      if (q.peeks.includes(count)) return q;
      setPeek(QUEST_PEEKS[count]);
      return { ...q, peeks: [...q.peeks, count] };
    });
  }, [count, active]);
  useEffect(() => {
    if (!peek) return;
    const t = window.setTimeout(() => setPeek(""), 7000);
    return () => window.clearTimeout(t);
  }, [peek]);

  // Таймер закончился — фокус на форму
  useEffect(() => {
    if (open && ready) formRef.current?.focus();
  }, [open, ready]);

  if (!quest) return null;
  const done = quest.status === "done";
  const caught = quest.status !== "active";
  const trail = nextTrail(quest.visited);
  const fold = (folded: boolean) => updateQuest((q) => ({ ...q, folded }));

  return (
    <>
      {!done && <aside aria-label="Квест «Побег Хакера»" className="hq hq-dock">
        <div role="status">
          {peek && active && (
            <div className="hq-peek flex items-end justify-end gap-3">
              <p className="hq-bubble mb-3 text-sm leading-snug" data-tail="right">{peek}</p>
              <span className="w-11 shrink-0"><AgentSprite emp={hacker} /></span>
            </div>
          )}
        </div>

        {caught && !quest.folded && (
          <div className="hq-peek flex items-end justify-end gap-3">
            <div className="hq-bubble mb-3 min-w-0 flex-1" data-tail="right">
              <p className="pr-6 text-sm font-bold">Сдаюсь! Вы меня поймали</p>
              <p className="mt-1 text-sm leading-snug">Держите приз: {PRIZE}.</p>
              <button type="button" onClick={() => setOpen(true)} className="hq-btn mt-3">Забрать приз</button>
              <button type="button" onClick={() => fold(true)} aria-label="Свернуть" className="hq-x"><X className="size-4" /></button>
            </div>
            <span className="w-11 shrink-0"><AgentSprite emp={hacker} /></span>
          </div>
        )}

        {(!caught || quest.folded) && (
          <div className="ml-auto w-fit max-w-full rounded-xl border bg-background text-sm shadow-lg">
            <button
              type="button"
              onClick={() => fold(!quest.folded)}
              aria-expanded={!quest.folded}
              className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-left"
            >
              <span className="w-5 shrink-0"><AgentSprite emp={hacker} staticOnly /></span>
              <span className="flex-1 whitespace-nowrap font-semibold tabular-nums">{caught ? "Хакер пойман: приз" : `Хакер: ${count} / ${QUEST_GOAL}`}</span>
              <ChevronDown className={`size-4 shrink-0 text-muted-foreground ${quest.folded ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>
            {!caught && !quest.folded && (
              <div className="flex items-center justify-between gap-3 border-t px-3 py-2">
                {trail && <a href={trail.href} className="min-w-0 truncate py-1 text-brand underline-offset-4 hover:underline">Свежий след: {trail.label}</a>}
                <button type="button" onClick={stopQuest} className="shrink-0 py-1 text-xs text-muted-foreground underline-offset-4 hover:underline">Выйти</button>
              </div>
            )}
          </div>
        )}
      </aside>}

      <Dialog.Root
        open={open}
        onOpenChange={setOpen}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Content
            aria-describedby={undefined}
            onInteractOutside={(e) => e.preventDefault()}
            className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-1.5rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-2xl border bg-background p-4 shadow-2xl sm:p-6"
          >
            <div className="flex items-start gap-3">
              <span className="w-10 shrink-0"><AgentSprite emp={hacker} /></span>
              <div className="min-w-0 flex-1">
                <Dialog.Title className="text-lg font-semibold leading-snug text-balance">{ready ? "Приз ваш — заполните форму" : "Хакер открывает приз"}</Dialog.Title>
                <p className="mt-1 text-sm text-muted-foreground">{PRIZE}.</p>
              </div>
              <Dialog.Close aria-label="Закрыть" className="inline-flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"><X className="size-4" /></Dialog.Close>
            </div>
            {ready ? (
              <div ref={formRef} tabIndex={-1} className="mt-5 outline-none">
                <LeadForm offer="hacker-quest-1m" compact defaultTask={`Квест «Побег Хакера»: ${PRIZE}`} onSent={() => updateQuest((q) => ({ ...q, status: "done" }))} />
              </div>
            ) : (
              <Countdown left={quest.left} />
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
