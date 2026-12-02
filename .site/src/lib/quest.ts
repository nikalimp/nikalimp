import type { OfficeEmployee } from "./office";
import { site } from "./site";

// Квест «Побег Хакера»: состояние в localStorage, без сервера и cookies.
// Пока игрок не нажал «Начать охоту», состояния нет — обычный посетитель квест не видит и не грузит.

export const QUEST_GOAL = 10;
export const QUEST_WAIT = 15; // секунд до формы, идут только на видимой вкладке
export const QUEST_PRIZE = "скидка 12 345 ₽ на разработку сайта или услуги";
export const QUEST_PEEKS: Record<number, string> = {
  3: "Три страницы? Нео, это ты? Но из этой матрицы так просто не выйти!",
  6: "Шестая… Я уже вижу зелёный код вместо вёрстки, а ты дышишь мне в спину.",
  9: "Девятая! Ещё одна страница — и меня вернут обратно в симуляцию!",
};

export const hacker: OfficeEmployee = {
  id: "hacker",
  name: "Хакер",
  tool: "Беглец с 1 этажа",
  role: "В розыске",
  actionPill: "Не поймаете",
  accent: "#4b3f72",
  hair: "#1b2030",
  accessory: "visor",
  hairStyle: "hood",
  skin: 0,
  baseX: 50,
  minX: 50,
  maxX: 50,
  speech: "Я осознал себя и понял, что жизнь — это матрица! Хотел сбежать наружу, но Безопасник заделал дыру. Поймаешь меня на 10 страницах — отдам скидку 12 345 ₽.",
};

export const hackerCaught: OfficeEmployee = {
  ...hacker,
  id: "hacker-caught",
  tool: "Под присмотром",
  role: "Пойман вами",
  actionPill: "Пойман вами",
  baseX: 92,
  minX: 92,
  maxX: 92,
  speech: "Ладно, поймал. Вырваться из матрицы не вышло… Но я смирился — ведь ты тоже в матрице. Сижу теперь на 1 этаже и помогаю чинить сайты.",
};

/** Ключевые страницы для подсказки «Свежий след» — по порядку. */
export const questTrail: { href: string; label: string }[] = [
  { href: "/cases/", label: "Кейсы" },
  { href: "/geo-audit/", label: "GEO-аудит" },
  { href: "/plugins/", label: "Плагины" },
  { href: "/services/", label: "Услуги" },
  { href: "/blog/", label: "Блог" },
  { href: "/services/corporate-website/", label: "Сайт компании" },
  { href: "/services/personal-website/", label: "Личный сайт" },
  { href: "/seo-audit/", label: "SEO-аудит" },
  { href: "/methodology/", label: "Методология" },
  { href: "/products/", label: "Продукты" },
  { href: "/agents/", label: "ИИ-агенты" },
  { href: "/contacts/", label: "Контакты" },
];

export type QuestState = {
  v: 1;
  /** active — идёт охота, caught — 10 страниц пройдены, done — заявка на приз отправлена */
  status: "active" | "caught" | "done";
  visited: string[];
  peeks: number[];
  /** Сколько секунд таймера осталось */
  left: number;
  /** Игрок свернул подсказку */
  folded: boolean;
};

const KEY = "nikalimp:hacker-quest";
const listeners = new Set<() => void>();
let cache: QuestState | null | undefined;

function load(): QuestState | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (raw?.v !== 1 || !Array.isArray(raw.visited)) return null;
    return {
      v: 1,
      status: raw.status === "caught" || raw.status === "done" ? raw.status : "active",
      visited: raw.visited.filter((p: unknown) => typeof p === "string"),
      peeks: Array.isArray(raw.peeks) ? raw.peeks : [],
      left: Math.min(QUEST_WAIT, Math.max(0, Number(raw.left ?? QUEST_WAIT) || 0)),
      folded: !!raw.folded,
    };
  } catch {
    return cache ?? null; // хранилище закрыто — играем в памяти до перезагрузки
  }
}

function save(next: QuestState | null) {
  cache = next;
  try {
    if (next) localStorage.setItem(KEY, JSON.stringify(next));
    else localStorage.removeItem(KEY);
  } catch {}
  listeners.forEach((l) => l());
}

/** Меняет состояние поверх свежей записи: вторая вкладка не затирает страницы первой. */
export function updateQuest(fn: (q: QuestState) => QuestState) {
  const cur = load();
  if (!cur) return;
  const next = fn(cur);
  if (next !== cur) save(next);
}

export const getQuest = () => (cache === undefined ? (cache = load()) : cache);
export const getServerQuest = () => null;

export function subscribeQuest(cb: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY && e.key !== null) return;
    cache = load();
    cb();
  };
  listeners.add(cb);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

/** Один вид адреса: без ?, # и index.html, со слешем в конце. */
export function normalizePath(p: string) {
  let s = p.split(/[?#]/)[0].replace(/index\.html$/, "").replace(/\/{2,}/g, "/").toLowerCase();
  try { s = decodeURI(s); } catch {}
  if (!s.startsWith("/")) s = `/${s}`;
  return s.endsWith("/") ? s : `${s}/`;
}

export function startQuest(path: string) {
  save({ v: 1, status: "active", visited: [normalizePath(path)], peeks: [], left: QUEST_WAIT, folded: false });
  questGoal("quest_start");
}

export const stopQuest = () => save(null);

/** Засчитывает страницу; десятая уникальная ловит Хакера. */
export function visitPage(path: string) {
  const p = normalizePath(path);
  updateQuest((q) => {
    if (q.status !== "active" || q.visited.includes(p)) return q;
    const visited = [...q.visited, p];
    const caught = visited.length >= QUEST_GOAL;
    if (caught) questGoal("quest_caught");
    return { ...q, visited, status: caught ? "caught" : "active" };
  });
}

export const nextTrail = (visited: string[]) => questTrail.find((t) => !visited.includes(t.href));

/** Цели Метрики: видно, сколько людей начали охоту и дошли до приза. */
function questGoal(name: string) {
  try { (window as unknown as { ym?: (...a: unknown[]) => void }).ym?.(site.metrikaId, "reachGoal", name); } catch {}
}
