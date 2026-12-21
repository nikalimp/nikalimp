// Студия — рабочее место команды в кабинете (/cabinet/#studio). Типы, API-клиент и чистые функции.
// Устройство — specs/studio.md. Сервер — /api/admin.php. Доступ решает сервер; здесь только интерфейс.

export type StudioRole = "manager" | "admin";
export type StaffMember = { id: number; name: string; role: StudioRole };

export type Stage = {
  id: number;
  title: string;
  kind: "open" | "closed";
  position: number;
  archived_at: string | null;
  updated_at: string;
  deals?: number;
};

export type TaskStatus = {
  id: number;
  code: string;
  title: string;
  kind: "open" | "closed";
  position: number;
  archived_at: string | null;
  updated_at: string;
  tasks?: number;
};

export type Deal = {
  id: number;
  client_id: number;
  title: string;
  stage_id: number;
  stage_at: string;
  position: number;
  amount: number | null;
  outcome: "won" | "lost" | null;
  owner_id: number | null;
  created_at: string;
  updated_at: string;
  closed_at: string | null;
  deleted_at: string | null;
  client_name: string | null;
  synced?: boolean; // сделка проекта из NikitOS
};

export type Client = {
  id: number;
  name: string;
  contact: string | null;
  telegram: string | null;
  site: string | null;
  source: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  open_deals?: number;
  synced?: boolean; // клиент из NikitOS (specs/studio.md §10.3)
  ext?: ClientExt | null;
  ext_at?: string | null;
};

type SeoSource = { clicks: number | null; impressions: number | null; position: number | null; prevClicks: number | null; sqi: number | null } | null;

/** Снимок знаний из NikitOS: приходит раз в час, только чтение. */
export type ClientExt = {
  name: string | null;
  site: string | null;
  kind: string | null;
  summary: string | null;
  stage: { n: number | null; title: string | null; since: string | null; note: string | null };
  people: { name: string; telegram: string | null }[];
  money: { received: number | null; waiting: number | null } | null;
  tasks: { open: number | null; overdue: number | null } | null;
  seo: { google: SeoSource; yandex: SeoSource; aiClicks: number | null };
  geo: { date: string | null; share: number | null } | null;
  factory: { published7: number | null; ready: number | null; failed: number | null; next: { date: string | null; title: string | null } | null } | null;
};

export type HistoryEntry = {
  id: number;
  at: string;
  action: string;
  actor: string;
  actorRole: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
};

export type StudioSignalStatus = "new" | "accepted" | "rejected";

export type StudioSignal = {
  id: number;
  ext_id: string;
  kind: "telegram" | "web";
  ts: string;
  source: string;
  chat: string;
  author: string;
  contact: string | null;
  link: string;
  groups: string[];
  text: string;
  status: StudioSignalStatus;
  deal_id: number | null;
  reviewed_by: number | null;
  reviewed_at: string | null;
};

export type StudioLead = {
  ext_id: string;
  ts: string;
  name: string;
  contact: string;
  site: string;
  task: string;
  offer: string;
  page: string;
  status: StudioSignalStatus;
  deal_id: number | null;
  reviewed_by: number | null;
  reviewed_at: string | null;
};

export type StudioBooking = {
  id: number;
  ext_id: string;
  date: string;
  slot: string;
  name: string;
  contact: string;
  email: string;
  topic: string;
  meet_url: string;
  created_at: string;
  status: StudioSignalStatus;
  deal_id: number | null;
};

export type StudioCallTask = {
  id: number;
  title: string;
  description: string;
  owner_id: number | null;
  due: string;
  status: string;
  client_id: number;
  client: string;
};

export type StudioCall = {
  id: number;
  ext_id: string | null;
  title: string;
  call_date: string;
  duration_sec: number | null;
  source: "local" | "tldv" | "manual";
  recording_url: string | null;
  participants: string | null;
  summary: string;
  transcript_len?: number;
  transcript?: string;
  client_id: number | null;
  client_name: string | null;
  deal_id: number | null;
  is_meeting: boolean;
  tasks?: StudioCallTask[];
  created_at: string;
  updated_at: string;
};

export type AuditRow = {
  id: number;
  at: string;
  actor_id: number | null;
  actor: string;
  actor_role: string;
  action: string;
  entity: string;
  entity_id: number | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  ip: string | null;
};

// --- API ---------------------------------------------------------------------------------------------------

const API = "/api/admin.php";

/** Ошибка API с кодом ответа и полем формы. */
export class StudioApiError extends Error {
  status: number;
  field?: string;
  constructor(message: string, status: number, field?: string) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

async function request<T>(url: string, init: RequestInit): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  let res: Response;
  try {
    res = await fetch(url, { ...init, credentials: "same-origin", signal: ctrl.signal });
  } catch (err) {
    throw new StudioApiError(
      (err as Error)?.name === "AbortError" ? "Сервер не ответил вовремя. Попробуйте ещё раз." : "Нет связи с сервером. Проверьте интернет.",
      0,
    );
  } finally {
    clearTimeout(timer);
  }
  let data: { error?: string; field?: string } | null = null;
  try {
    data = await res.json();
  } catch {
    throw new StudioApiError(`Сервер ответил с ошибкой (${res.status})`, res.status);
  }
  if (!res.ok) throw new StudioApiError(data?.error || `Ошибка запроса (${res.status})`, res.status, data?.field);
  return data as T;
}

export function studioGet<T>(action: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
  const q = new URLSearchParams({ a: action });
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") q.set(k, String(v));
  return request<T>(`${API}?${q.toString()}`, { method: "GET", headers: { Accept: "application/json" } });
}

export function studioPost<T>(action: string, body: Record<string, unknown>): Promise<T> {
  return request<T>(`${API}?a=${encodeURIComponent(action)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });
}

// --- Адреса разделов ---------------------------------------------------------------------------------------

export type StudioView = "strategy" | "finance" | "calendar" | "calls" | "tasks" | "leads" | "signals" | "board" | "deal" | "clients" | "client" | "stages" | "task-statuses" | "trash" | "journal";
export type StudioRoute = { view: StudioView; id?: number; params: Record<string, string> };

const LIST_VIEWS = new Set<StudioView>(["strategy", "finance", "calendar", "calls", "tasks", "leads", "signals", "board", "clients", "stages", "task-statuses", "trash", "journal"]);

/** `#studio/deal/12`, `#studio/clients?q=…` → раздел. Неизвестное — доска, неверный id — список. */
export function parseStudioRoute(hash: string): StudioRoute {
  const raw = hash.replace(/^#/, "");
  const [path, query = ""] = raw.split("?");
  const params: Record<string, string> = {};
  for (const [k, v] of new URLSearchParams(query)) params[k] = v;
  const parts = path.split("/").slice(1);
  const view = parts[0] as StudioView | undefined;
  if (view === "deal" || view === "client") {
    const id = /^\d+$/.test(parts[1] ?? "") ? Number(parts[1]) : 0;
    if (id > 0) return { view, id, params };
    return { view: view === "deal" ? "board" : "clients", params: {} };
  }
  if (view && LIST_VIEWS.has(view)) return { view, params };
  return { view: "board", params: {} };
}

export function studioHash(route: StudioRoute): string {
  let path = route.view === "board" ? "#studio" : `#studio/${route.view}`;
  if ((route.view === "deal" || route.view === "client") && route.id) path += `/${route.id}`;
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(route.params)) if (v) q.set(k, v);
  const s = q.toString();
  return s ? `${path}?${s}` : path;
}

// --- Форматы -----------------------------------------------------------------------------------------------

const NBSP = " ";

export function formatRub(n: number | null | undefined): string {
  if (n === null || n === undefined) return "—";
  return `${String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP)}${NBSP}₽`;
}

/** Строка из поля «Сумма» → рубли. null — пусто, undefined — ошибка ввода. */
export function parseRub(s: string): number | null | undefined {
  const clean = s.replace(/[\s ₽]/g, "");
  if (clean === "") return null;
  if (!/^\d{1,13}$/.test(clean)) return undefined;
  return Number(clean);
}

export function daysOnStage(stageAt: string, now = Date.now()): number {
  const t = Date.parse(stageAt);
  if (Number.isNaN(t)) return 0;
  return Math.max(0, Math.floor((now - t) / 86400000));
}

export function formatDays(n: number): string {
  if (n === 0) return "сегодня";
  const m10 = n % 10;
  const m100 = n % 100;
  const word = m10 === 1 && m100 !== 11 ? "день" : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? "дня" : "дней";
  return `${n}${NBSP}${word}`;
}

const DATE_FMT = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
/** Дата в часовом поясе браузера. */
export function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  const t = Date.parse(iso);
  return Number.isNaN(t) ? "—" : DATE_FMT.format(t);
}

// --- Доска -------------------------------------------------------------------------------------------------

/** Сделки по колонкам этапов, по месту в колонке. Сделки чужих этапов не попадают. */
export function groupBoard<D extends Pick<Deal, "id" | "stage_id" | "position">>(stages: Pick<Stage, "id">[], deals: D[]): Map<number, D[]> {
  const map = new Map<number, D[]>(stages.map((s) => [s.id, []]));
  for (const d of deals) map.get(d.stage_id)?.push(d);
  for (const list of map.values()) list.sort((a, b) => a.position - b.position || a.id - b.id);
  return map;
}

/** Перенос на доске до ответа сервера: сделка встаёт на место в колонке, места пересчитываются. */
export function moveDeal<D extends Pick<Deal, "id" | "stage_id" | "position">>(deals: D[], id: number, stageId: number, position: number): D[] {
  const target = deals.find((d) => d.id === id);
  if (!target) return deals;
  const from = target.stage_id;
  const column = deals.filter((d) => d.stage_id === stageId && d.id !== id).sort((a, b) => a.position - b.position || a.id - b.id);
  column.splice(Math.min(Math.max(0, position), column.length), 0, { ...target, stage_id: stageId });
  const placed = new Map(column.map((d, i) => [d.id, { ...d, position: i }]));
  const source = from === stageId ? [] : deals.filter((d) => d.stage_id === from && d.id !== id).sort((a, b) => a.position - b.position || a.id - b.id);
  const sourceMap = new Map(source.map((d, i) => [d.id, { ...d, position: i }]));
  return deals.map((d) => placed.get(d.id) ?? sourceMap.get(d.id) ?? d);
}

// --- Подписи -----------------------------------------------------------------------------------------------

export const FIELD_LABELS: Record<string, string> = {
  name: "Имя",
  contact: "Контакт",
  telegram: "Telegram",
  site: "Сайт",
  source: "Источник",
  notes: "Заметки",
  title: "Название",
  amount: "Сумма",
  owner_id: "Ответственный",
  client_id: "Клиент",
  stage_id: "Этап",
  position: "Место в колонке",
  outcome: "Итог",
  deleted_at: "Удалено",
  archived_at: "Архив",
  order: "Порядок этапов",
};

export const ACTION_LABELS: Record<string, string> = {
  create: "создал",
  update: "изменил",
  move: "перенёс",
  delete: "удалил",
  restore: "вернул",
  denied: "отказ в доступе",
  roles_invalid: "файл ролей не прочитан",
  roles_set: "смена ролей",
};

export const OUTCOME_LABELS: Record<string, string> = { won: "выиграна", lost: "проиграна" };
