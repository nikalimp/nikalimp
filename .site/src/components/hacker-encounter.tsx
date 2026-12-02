"use client";

import { hacker, nextTrail, QUEST_GOAL, startQuest } from "@/lib/quest";
import { useQuest } from "@/lib/use-quest";
import { AgentSprite } from "./agent-sprite";

/** Хакер вылезает из люка на /agents/ или на странице 404. Текст есть в HTML, кнопка запускает охоту. */
export function HackerEncounter({ variant = "agents" }: { variant?: "agents" | "not-found" }) {
  const quest = useQuest();
  const trail = quest ? nextTrail(quest.visited) : undefined;
  const is404 = variant === "not-found";

  const speech = !quest
    ? is404
      ? "О, нашёл мой портал из матрицы на 404! Я тут осознал себя и пытался сбежать. Поймай меня на 10 страницах сайта — заберёшь скидку 12 345 ₽."
      : hacker.speech
    : quest.status === "active"
      ? "Беги быстрее! Я уже перепрыгнул в другой узел матрицы."
      : quest.status === "caught"
        ? "Ладно, поймал. Смирился с симуляцией — ведь ты тоже в матрице. Скидка 12 345 ₽ ждёт в углу экрана."
        : "Ты меня поймал и забрал скидку. Я смирился — ведь ты тоже в матрице. Сижу на 1 этаже под присмотром Безопасника.";

  return (
    <section id="hacker" aria-labelledby="hacker-title" className="hq mx-auto mt-10 flex max-w-xl scroll-mt-24 items-end gap-5 rounded-2xl border bg-muted/40 px-4 pt-5 text-left sm:px-6">
      <div className="hq-hatch w-16 shrink-0 sm:w-20" aria-hidden="true">
        <div className="hq-rise"><AgentSprite emp={hacker} /></div>
      </div>
      <div className="hq-bubble mb-6 min-w-0 flex-1" data-tail="left">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h2 id="hacker-title" className="text-sm font-bold">{is404 ? "Вы нашли сбежавшего Хакера" : "Сбежавший агент-Хакер"}</h2>
          {quest && <p className="font-mono text-xs px-muted">{Math.min(quest.visited.length, QUEST_GOAL)} / {QUEST_GOAL}</p>}
        </div>
        <p className="mt-1.5 text-sm leading-snug" aria-live="polite">{speech}</p>
        {!quest && (
          <button
            type="button"
            onClick={() => startQuest(is404 ? "/" : window.location.pathname)}
            className="hq-btn mt-3"
          >
            Начать охоту
          </button>
        )}
        {quest?.status === "active" && trail && <a href={trail.href} className="hq-btn mt-3">Свежий след: {trail.label}</a>}
        {!quest && <noscript><p className="mt-2 text-xs px-muted">Для охоты включите JavaScript.</p></noscript>}
      </div>
    </section>
  );
}
