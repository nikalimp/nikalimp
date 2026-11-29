"use client";

import { hacker, nextTrail, QUEST_GOAL, startQuest } from "@/lib/quest";
import { useQuest } from "@/lib/use-quest";
import { AgentSprite } from "./agent-sprite";

/** Хакер вылезает из люка на /agents/. Текст есть в HTML, кнопка запускает охоту. */
export function HackerEncounter() {
  const quest = useQuest();
  const trail = quest ? nextTrail(quest.visited) : undefined;

  const speech = !quest
    ? hacker.speech
    : quest.status === "active"
      ? "Бегите быстрее! Я уже на другой странице."
      : quest.status === "caught"
        ? "Ладно, вы меня поймали. Приз ждёт в углу экрана."
        : "Вы меня поймали и забрали приз. Сижу тихо, чиню сайты.";

  return (
    <section id="hacker" aria-labelledby="hacker-title" className="hq mx-auto mt-10 flex max-w-xl scroll-mt-24 items-end gap-5 rounded-2xl border bg-muted/40 px-4 pt-5 sm:px-6">
      <div className="hq-hatch w-16 shrink-0 sm:w-20" aria-hidden="true">
        <div className="hq-rise"><AgentSprite emp={hacker} /></div>
      </div>
      <div className="hq-bubble mb-6 min-w-0 flex-1" data-tail="left">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h2 id="hacker-title" className="text-sm font-bold">Сбежавший агент-Хакер</h2>
          {quest && <p className="font-mono text-xs px-muted">{Math.min(quest.visited.length, QUEST_GOAL)} / {QUEST_GOAL}</p>}
        </div>
        <p className="mt-1.5 text-sm leading-snug" aria-live="polite">{speech}</p>
        {!quest && <button type="button" onClick={() => startQuest(window.location.pathname)} className="hq-btn mt-3">Начать охоту</button>}
        {quest?.status === "active" && trail && <a href={trail.href} className="hq-btn mt-3">Свежий след: {trail.label}</a>}
        {!quest && <noscript><p className="mt-2 text-xs px-muted">Для охоты включите JavaScript.</p></noscript>}
      </div>
    </section>
  );
}
