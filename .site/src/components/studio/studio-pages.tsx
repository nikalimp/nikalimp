"use client";

// Экраны Студии кроме доски: сделка, клиенты, клиент, этапы, корзина, журнал.
import { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Archive, ArchiveRestore, ChevronLeft, ChevronRight, Pencil, Plus, RotateCcw, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import {
  ACTION_LABELS,
  FIELD_LABELS,
  formatDateTime,
  formatRub,
  OUTCOME_LABELS,
  studioGet,
  studioPost,
  type AuditRow,
  type Client,
  type ClientExt,
  type Deal,
  type HistoryEntry,
  type StaffMember,
  type Stage,
  type TaskStatus,
  StudioApiError,
} from "@/lib/studio";
import { ClientForm, DealForm } from "./studio-forms";
import { ConfirmDialog, Empty, ErrorState, HistoryList, INPUT, Loading, Modal } from "./studio-shared";

function useLoad<T>(fn: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const load = useCallback(() => {
    setError(null);
    fn().then(setData).catch(setError);
  }, [fn]);
  useEffect(load, [load]);
  return { data, error, load, setData };
}

function errText(err: unknown) {
  return err instanceof Error ? err.message : "Ошибка";
}

function Pager({ page, total, size, onPage }: { page: number; total: number; size: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (pages <= 1) return null;
  return (
    <nav className="flex items-center justify-end gap-2 text-sm" aria-label="Страницы">
      <Button type="button" size="sm" variant="outline" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Назад">
        <ChevronLeft aria-hidden="true" />
      </Button>
      <span className="tabular-nums text-muted-foreground">
        {page} из {pages}
      </span>
      <Button type="button" size="sm" variant="outline" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Вперёд">
        <ChevronRight aria-hidden="true" />
      </Button>
    </nav>
  );
}

function Section({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="rounded-xl border bg-card p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

// --- Сделка ------------------------------------------------------------------------------------------------

type DealData = { deal: Deal; client: Client; history: HistoryEntry[] };

export function StudioDeal({ id, role, staff, onOpenClient, onBack }: { id: number; role: string; staff: StaffMember[]; onOpenClient: (id: number) => void; onBack: () => void }) {
  const fetcher = useCallback(() => studioGet<DealData>("deal", { id }), [id]);
  const { data, error, load } = useLoad(fetcher);
  const [meta, setMeta] = useState<{ stages: Stage[]; staff: StaffMember[] } | null>(null);
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    studioGet<{ stages: Stage[] }>("stages").then((r) => setMeta({ stages: r.stages, staff })).catch(() => {});
  }, [staff]);

  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!data) return <Loading />;
  const { deal, client, history } = data;
  const stage = meta?.stages.find((s) => s.id === deal.stage_id);
  const names: Record<number, string> = {};
  for (const s of meta?.stages ?? []) names[s.id] = s.title;
  const ownerNames: Record<number, string> = {};
  for (const s of meta?.staff ?? []) ownerNames[s.id] = s.name;

  async function remove() {
    setBusy(true);
    try {
      await studioPost("deal_delete", { id: deal.id });
      toast({ title: "Сделка в корзине", description: "Вернуть её можно в разделе «Корзина»." });
      onBack();
    } catch (err) {
      toast({ title: "Не удалось удалить", description: errText(err), tone: "error" });
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  }

  return (
    <div className="space-y-4">
      <Button type="button" variant="ghost" size="sm" onClick={onBack}>
        <ChevronLeft aria-hidden="true" /> К доске
      </Button>
      <a className="ml-2 text-sm text-brand hover:underline" href={"#studio/tasks?client=" + client.id + "&deal=" + deal.id}>Задачи</a>
      <Section
        title={deal.title}
        action={
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setEditing(true)} disabled={!meta}>
              <Pencil aria-hidden="true" /> Изменить
            </Button>
            {role === "admin" && (
              <Button type="button" size="sm" variant="outline" onClick={() => setConfirm(true)}>
                <Trash2 aria-hidden="true" /> Удалить
              </Button>
            )}
          </div>
        }
      >
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">Клиент</dt>
            <dd>
              <button type="button" className="font-medium text-brand hover:underline" onClick={() => onOpenClient(client.id)}>
                {client.name}
              </button>
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Этап</dt>
            <dd>
              {stage?.title ?? "—"}
              {deal.outcome && ` · ${OUTCOME_LABELS[deal.outcome]}`}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Сумма</dt>
            <dd className="tabular-nums">{formatRub(deal.amount)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Ответственный</dt>
            <dd>{deal.owner_id ? (ownerNames[deal.owner_id] ?? "—") : "Не выбран"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Создана</dt>
            <dd>{formatDateTime(deal.created_at)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">На этапе с</dt>
            <dd>{formatDateTime(deal.stage_at)}</dd>
          </div>
        </dl>
        {deal.synced && (
          <p className="mt-4 rounded-md bg-muted/50 p-3 text-sm text-muted-foreground">
            Сделка проекта из NikitOS. Этап, название и сумма меняются, когда Ник меняет их в NikitOS. Ручной перенос сохраняется до следующей смены этапа проекта.
          </p>
        )}
      </Section>
      <Section title="История изменений">
        <HistoryList items={history} names={{ ...names, ...ownerNames }} />
      </Section>

      <Modal open={editing} onOpenChange={setEditing} title="Изменить сделку" wide>
        {meta && (
          <DealForm
            deal={deal}
            stages={meta.stages}
            staff={meta.staff}
            onSaved={() => {
              setEditing(false);
              load();
            }}
            onCancel={() => setEditing(false)}
          />
        )}
      </Modal>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Удалить сделку?"
        text={<>Сделка «{deal.title}» уйдёт в корзину. Вернуть её можно в разделе «Корзина».</>}
        action="Удалить"
        busy={busy}
        onConfirm={remove}
      />
    </div>
  );
}

// --- Знания из NikitOS ------------------------------------------------------------------------------------

const NUM = new Intl.NumberFormat("ru-RU");
function num(n: number | null | undefined) {
  return n === null || n === undefined ? "—" : NUM.format(Math.round(n));
}
function ymdRu(s: string | null | undefined) {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split("-");
  return `${d}.${m}.${y}`;
}
function seoLine(src: ClientExt["seo"]["google"]) {
  if (!src) return "не подключён";
  const prev = src.prevClicks !== null && src.prevClicks !== undefined ? ` (было ${num(src.prevClicks)})` : "";
  const pos = src.position ? ` · позиция ${src.position.toFixed(1).replace(".", ",")}` : "";
  return `${num(src.clicks)} кликов${prev}${pos}`;
}

/** Блок «Из NikitOS»: снимок знаний о проекте. Только чтение, обновляется раз в час. */
function NikitosPanel({ ext, at }: { ext: ClientExt; at: string | null | undefined }) {
  const since = ymdRu(ext.stage.since);
  const nextDate = ymdRu(ext.factory?.next?.date);
  const geoDate = ymdRu(ext.geo?.date);
  const rows: [string, React.ReactNode][] = [
    ["Этап проекта", ext.stage.n === null ? "—" : `${ext.stage.n}. ${ext.stage.title ?? ""}${since ? ` · с ${since}` : ""}`],
    [
      "Люди",
      ext.people.length === 0
        ? "—"
        : ext.people.map((p, i) => (
            <span key={p.name}>
              {i > 0 && ", "}
              {p.name}
              {p.telegram && (
                <>
                  {" "}
                  <a className="text-brand hover:underline" href={`https://t.me/${p.telegram}`} target="_blank" rel="noreferrer">
                    @{p.telegram}
                  </a>
                </>
              )}
            </span>
          )),
    ],
    ["Деньги", ext.money ? <span className="tabular-nums">получено {formatRub(ext.money.received ?? 0)} · ждём {formatRub(ext.money.waiting ?? 0)}</span> : "—"],
    ["Задачи", ext.tasks ? <span className="tabular-nums">открыто {num(ext.tasks.open)} · просрочено {num(ext.tasks.overdue)}</span> : "—"],
    ["Google, 28 дней", <span className="tabular-nums">{seoLine(ext.seo.google)}</span>],
    [
      "Яндекс, 28 дней",
      <span className="tabular-nums">
        {seoLine(ext.seo.yandex)}
        {ext.seo.yandex?.sqi ? ` · ИКС ${num(ext.seo.yandex.sqi)}` : ""}
      </span>,
    ],
    ["Выдача ИИ Google", ext.seo.aiClicks === null ? "—" : <span className="tabular-nums">{num(ext.seo.aiClicks)} кликов за 28 дней</span>],
    [
      "GEO",
      ext.geo && ext.geo.share !== null ? (
        <span className="tabular-nums">
          {String(ext.geo.share).replace(".", ",")}% ответов{geoDate ? ` · замер ${geoDate}` : ""}
        </span>
      ) : (
        "замеров нет"
      ),
    ],
    [
      "Контент-завод",
      ext.factory ? (
        <span>
          <span className="tabular-nums">
            вышло за неделю {num(ext.factory.published7)} · готово {num(ext.factory.ready)}
            {ext.factory.failed ? ` · ошибок ${num(ext.factory.failed)}` : ""}
          </span>
          {ext.factory.next?.title && (
            <span className="block text-muted-foreground">
              Следующая{nextDate ? ` ${nextDate}` : ""}: {ext.factory.next.title}
            </span>
          )}
        </span>
      ) : (
        "не подключён"
      ),
    ],
  ];
  return (
    <Section title="Из NikitOS" action={<span className="text-xs text-muted-foreground">обновлено {formatDateTime(at ?? null)}</span>}>
      {ext.summary && <p className="mb-4 text-sm text-muted-foreground">{ext.summary}</p>}
      <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="break-words">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-xs text-muted-foreground">Ник ведёт эти данные в NikitOS. Здесь они только для чтения и обновляются раз в час.</p>
    </Section>
  );
}

// --- Клиенты -----------------------------------------------------------------------------------------------

type ClientsData = { total: number; page: number; pageSize: number; clients: Client[] };

export function StudioClients({
  params,
  onParams,
  onOpenClient,
}: {
  params: Record<string, string>;
  onParams: (p: Record<string, string>) => void;
  onOpenClient: (id: number) => void;
}) {
  const page = Number(params.page) || 1;
  const sort = params.sort === "name" ? "name" : "updated";
  const q = params.q ?? "";
  const fetcher = useCallback(() => studioGet<ClientsData>("clients", { q, page, sort }), [q, page, sort]);
  const { data, error, load } = useLoad(fetcher);
  const [search, setSearch] = useState(q);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      if (search !== q) onParams({ q: search, sort: params.sort ?? "", page: "" });
    }, 300);
    return () => clearTimeout(t);
  }, [search, q, params.sort, onParams]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input type="search" aria-label="Поиск клиентов" className={`${INPUT} pl-8`} placeholder="Имя, Telegram или сайт" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Сортировка</span>
          <select className={`${INPUT} w-auto`} value={sort} onChange={(e) => onParams({ q, sort: e.target.value === "name" ? "name" : "", page: "" })}>
            <option value="updated">Недавние</option>
            <option value="name">По имени</option>
          </select>
        </label>
        <Button type="button" onClick={() => setCreating(true)} className="ml-auto">
          <Plus aria-hidden="true" /> Клиент
        </Button>
      </div>

      {error ? (
        <ErrorState error={error} onRetry={load} />
      ) : !data ? (
        <Loading />
      ) : data.clients.length === 0 ? (
        <Empty>{q ? "Никого не нашли. Проверьте написание." : "Клиентов пока нет. Добавьте первого."}</Empty>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border bg-card">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="border-b text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Имя</th>
                  <th className="px-3 py-2 font-medium">Telegram</th>
                  <th className="px-3 py-2 font-medium">Сайт</th>
                  <th className="px-3 py-2 font-medium">Источник</th>
                  <th className="px-3 py-2 text-right font-medium">Сделок</th>
                  <th className="px-3 py-2 text-right font-medium">Изменён</th>
                </tr>
              </thead>
              <tbody>
                {data.clients.map((c) => (
                  <tr key={c.id} className="border-b last:border-0 hover:bg-accent/40">
                    <td className="max-w-[16rem] truncate px-3 py-2">
                      <button type="button" className="font-medium hover:underline" onClick={() => onOpenClient(c.id)}>
                        {c.name}
                      </button>
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">{c.telegram ? `@${c.telegram}` : "—"}</td>
                    <td className="max-w-[12rem] truncate px-3 py-2 text-muted-foreground" title={c.site ?? undefined}>{c.site ?? "—"}</td>
                    <td className="px-3 py-2 text-muted-foreground">{c.source ?? "—"}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{c.open_deals ?? 0}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right text-muted-foreground">{formatDateTime(c.updated_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={data.page} total={data.total} size={data.pageSize} onPage={(p) => onParams({ q, sort: params.sort ?? "", page: String(p) })} />
        </>
      )}

      <Modal open={creating} onOpenChange={setCreating} title="Новый клиент" wide>
        <ClientForm
          onSaved={(c) => {
            setCreating(false);
            onOpenClient(c.id);
          }}
          onCancel={() => setCreating(false)}
        />
      </Modal>
    </div>
  );
}

type ClientData = { managerId: number | null; shared: boolean; client: Client; deals: Deal[]; history: HistoryEntry[] };

export function StudioClient({ id, role, staff, onOpenDeal, onBack }: { id: number; role: string; staff: StaffMember[]; onOpenDeal: (id: number) => void; onBack: () => void }) {
  const fetcher = useCallback(() => studioGet<ClientData>("client", { id }), [id]);
  const { data, error, load } = useLoad(fetcher);
  const [editing, setEditing] = useState(false);
  const [newDeal, setNewDeal] = useState<{ stages: Stage[]; staff: StaffMember[] } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!data) return <Loading />;
  const { client, deals, history } = data;

  async function openNewDeal() {
    try {
      const r = await studioGet<{ stages: Stage[] }>("stages");
      setNewDeal({ stages: r.stages, staff });
    } catch (err) {
      toast({ title: "Не удалось открыть форму", description: errText(err), tone: "error" });
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await studioPost("client_delete", { id: client.id });
      toast({ title: "Клиент в корзине", description: "Его сделки тоже ушли в корзину." });
      onBack();
    } catch (err) {
      toast({ title: "Не удалось удалить", description: errText(err), tone: "error" });
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  }

  const rows: [string, React.ReactNode][] = [
    ["Telegram", client.telegram ? <a className="text-brand hover:underline" href={`https://t.me/${client.telegram}`} target="_blank" rel="noreferrer">@{client.telegram}</a> : "—"],
    ["Контакт", client.contact ?? "—"],
    ["Сайт", client.site ? <a className="text-brand hover:underline" href={`https://${client.site}`} target="_blank" rel="noreferrer nofollow">{client.site}</a> : "—"],
    ["Источник", client.source ?? "—"],
  ];

  return (
    <div className="space-y-4">
      <Button type="button" variant="ghost" size="sm" onClick={onBack}>
        <ChevronLeft aria-hidden="true" /> К списку клиентов
      </Button>
      <a className="ml-2 text-sm text-brand hover:underline" href={"#studio/tasks?client=" + client.id}>Задачи</a>
      {role === "admin" && !data.shared && (
        <label className="flex flex-wrap items-center gap-3 text-sm">
          Доступ менеджера
          <select
            className="rounded-md border bg-background p-2"
            disabled={busy}
            value={data.managerId ?? ""}
            onChange={async (event) => {
              const managerId = Number(event.target.value) || null;
              setBusy(true);
              try {
                await studioPost("client_assign", { client_id: client.id, manager_id: managerId });
                load();
                toast({ title: managerId ? "Доступ передан менеджеру" : "Доступ менеджера отозван" });
              } catch (err) {
                toast({ title: "Не удалось изменить доступ", description: errText(err), tone: "error" });
              } finally {
                setBusy(false);
              }
            }}
          >
            <option value="">Только администраторы</option>
            {staff.filter((s) => s.role === "manager").map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
      )}
      <Section
        title={client.name}
        action={
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setEditing(true)}>
              <Pencil aria-hidden="true" /> Изменить
            </Button>
            {role === "admin" && (
              <Button type="button" size="sm" variant="outline" onClick={() => setConfirm(true)}>
                <Trash2 aria-hidden="true" /> Удалить
              </Button>
            )}
          </div>
        }
      >
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="break-words">{v}</dd>
            </div>
          ))}
        </dl>
        {client.notes && <p className="mt-4 whitespace-pre-wrap rounded-md bg-muted/50 p-3 text-sm">{client.notes}</p>}
      </Section>
      {client.ext && <NikitosPanel ext={client.ext} at={client.ext_at} />}
      <Section
        title="Сделки"
        action={
          <Button type="button" size="sm" onClick={openNewDeal}>
            <Plus aria-hidden="true" /> Сделка
          </Button>
        }
      >
        {deals.length === 0 ? (
          <p className="text-sm text-muted-foreground">Сделок нет.</p>
        ) : (
          <ul className="divide-y text-sm">
            {deals.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-3 py-2">
                <button type="button" className="truncate text-left font-medium hover:underline" onClick={() => onOpenDeal(d.id)}>
                  {d.title}
                </button>
                <span className="shrink-0 tabular-nums">
                  {formatRub(d.amount)}
                  {d.outcome && <span className="ml-2 text-xs text-muted-foreground">{OUTCOME_LABELS[d.outcome]}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title="История изменений">
        <HistoryList items={history} />
      </Section>

      <Modal open={editing} onOpenChange={setEditing} title="Изменить клиента" wide>
        <ClientForm
          client={client}
          onSaved={() => {
            setEditing(false);
            load();
          }}
          onCancel={() => setEditing(false)}
        />
      </Modal>
      <Modal open={newDeal !== null} onOpenChange={(v) => !v && setNewDeal(null)} title="Новая сделка" wide>
        {newDeal && (
          <DealForm
            stages={newDeal.stages}
            staff={newDeal.staff}
            initialClient={client}
            onSaved={() => {
              setNewDeal(null);
              load();
            }}
            onCancel={() => setNewDeal(null)}
          />
        )}
      </Modal>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Удалить клиента?"
        text={
          <>
            Клиент «{client.name}» и его сделки ({deals.length}) уйдут в корзину. Вернуть их можно в разделе «Корзина».
          </>
        }
        action="Удалить"
        busy={busy}
        onConfirm={remove}
      />
    </div>
  );
}

// --- Этапы -------------------------------------------------------------------------------------------------

export function StudioStages() {
  const fetcher = useCallback(() => studioGet<{ stages: Stage[] }>("stages"), []);
  const { data, error, load, setData } = useLoad(fetcher);
  const [title, setTitle] = useState("");
  const [renaming, setRenaming] = useState<Stage | null>(null);
  const [renameTitle, setRenameTitle] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(action: string, body: Record<string, unknown>, done?: string) {
    setBusy(true);
    try {
      const r = await studioPost<{ stages?: Stage[] }>(action, body);
      if (r.stages) setData({ stages: r.stages });
      else load();
      if (done) toast({ title: done });
      return true;
    } catch (err) {
      toast({ title: "Не получилось", description: errText(err), tone: "error" });
      if (err instanceof StudioApiError && err.status === 409) load();
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!data) return <Loading />;
  const active = data.stages.filter((s) => !s.archived_at);
  const archived = data.stages.filter((s) => s.archived_at);

  function shift(index: number, dir: -1 | 1) {
    const ids = active.map((s) => s.id);
    const j = index + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[index], ids[j]] = [ids[j], ids[index]];
    run("stage_reorder", { ids });
  }

  return (
    <div className="space-y-4">
      <Section title="Этапы доски">
        <ol className="divide-y text-sm">
          {active.map((s, i) => (
            <li key={s.id} className="flex items-center gap-2 py-2">
              <span className="w-6 shrink-0 text-right tabular-nums text-muted-foreground">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate font-medium">
                {s.title}
                {s.kind === "closed" && <span className="ml-2 text-xs font-normal text-muted-foreground">для закрытых сделок</span>}
              </span>
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{s.deals ?? 0}</span>
              <Button type="button" size="icon" variant="ghost" className="size-8" aria-label={`«${s.title}» выше`} disabled={busy || i === 0} onClick={() => shift(i, -1)}>
                <ArrowUp aria-hidden="true" />
              </Button>
              <Button type="button" size="icon" variant="ghost" className="size-8" aria-label={`«${s.title}» ниже`} disabled={busy || i === active.length - 1} onClick={() => shift(i, 1)}>
                <ArrowDown aria-hidden="true" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-8"
                aria-label={`Переименовать «${s.title}»`}
                onClick={() => {
                  setRenaming(s);
                  setRenameTitle(s.title);
                }}
              >
                <Pencil aria-hidden="true" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-8"
                aria-label={`Убрать «${s.title}» в архив`}
                title={s.kind === "closed" ? "Этап для закрытых сделок нельзя убрать в архив" : undefined}
                disabled={busy || s.kind === "closed"}
                onClick={() => run("stage_archive", { id: s.id }, `Этап «${s.title}» в архиве`)}
              >
                <Archive aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ol>
        <form
          className="mt-4 flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await run("stage_save", { title }, "Этап добавлен")) setTitle("");
          }}
        >
          <label className="sr-only" htmlFor="new-stage">
            Название нового этапа
          </label>
          <input id="new-stage" className={INPUT} maxLength={40} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Новый этап" />
          <Button type="submit" disabled={busy || !title.trim()}>
            <Plus aria-hidden="true" /> Добавить
          </Button>
        </form>
      </Section>
      {archived.length > 0 && (
        <Section title="Архив">
          <ul className="divide-y text-sm">
            {archived.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2 py-2">
                <span className="truncate text-muted-foreground" title={s.title}>{s.title}</span>
                <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => run("stage_restore", { id: s.id }, `Этап «${s.title}» вернули`)}>
                  <ArchiveRestore aria-hidden="true" /> Вернуть
                </Button>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Modal open={renaming !== null} onOpenChange={(v) => !v && setRenaming(null)} title="Переименовать этап">
        {renaming && (
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await run("stage_save", { id: renaming.id, title: renameTitle, updated_at: renaming.updated_at }, "Этап переименован")) setRenaming(null);
            }}
          >
            <label className="sr-only" htmlFor="rename-stage">
              Название этапа
            </label>
            <input id="rename-stage" className={INPUT} maxLength={40} value={renameTitle} onChange={(e) => setRenameTitle(e.target.value)} />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setRenaming(null)}>
                Отмена
              </Button>
              <Button type="submit" disabled={busy || !renameTitle.trim()}>
                Сохранить
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

export function StudioTaskStatuses() {
  const fetcher = useCallback(() => studioGet<{ statuses: TaskStatus[] }>("task_statuses"), []);
  const { data, error, load, setData } = useLoad(fetcher);
  const [title, setTitle] = useState("");
  const [renaming, setRenaming] = useState<TaskStatus | null>(null);
  const [renameTitle, setRenameTitle] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(action: string, body: Record<string, unknown>, done?: string) {
    setBusy(true);
    try {
      const r = await studioPost<{ statuses?: TaskStatus[] }>(action, body);
      if (r.statuses) setData({ statuses: r.statuses });
      else load();
      if (done) toast({ title: done });
      return true;
    } catch (err) {
      toast({ title: "Не получилось", description: errText(err), tone: "error" });
      if (err instanceof StudioApiError && err.status === 409) load();
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!data) return <Loading />;
  const active = data.statuses.filter((s) => !s.archived_at);
  const archived = data.statuses.filter((s) => s.archived_at);

  function shift(index: number, dir: -1 | 1) {
    const ids = active.map((s) => s.id);
    const j = index + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[index], ids[j]] = [ids[j], ids[index]];
    void run("task_status_reorder", { ids });
  }

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">
        Колонки канбана и статусы задач сохраняются на сервере и действуют для всех сотрудников Студии.
      </p>
      <Section title="Статусы задач">
        <ol className="divide-y text-sm">
          {active.map((s, i) => (
            <li key={s.id} className="flex items-center gap-2 py-2">
              <span className="w-6 shrink-0 text-right tabular-nums text-muted-foreground">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate font-medium">
                {s.title}
                {s.kind === "closed" && <span className="ml-2 text-xs font-normal text-muted-foreground">для завершённых задач</span>}
              </span>
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{s.tasks ?? 0}</span>
              <Button type="button" size="icon" variant="ghost" className="size-8" aria-label={`«${s.title}» выше`} disabled={busy || i === 0} onClick={() => shift(i, -1)}>
                <ArrowUp aria-hidden="true" />
              </Button>
              <Button type="button" size="icon" variant="ghost" className="size-8" aria-label={`«${s.title}» ниже`} disabled={busy || i === active.length - 1} onClick={() => shift(i, 1)}>
                <ArrowDown aria-hidden="true" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-8"
                aria-label={`Переименовать «${s.title}»`}
                onClick={() => {
                  setRenaming(s);
                  setRenameTitle(s.title);
                }}
              >
                <Pencil aria-hidden="true" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-8"
                aria-label={`Убрать «${s.title}» в архив`}
                title={s.kind === "closed" ? "Статус для завершённых задач нельзя убрать в архив" : undefined}
                disabled={busy || s.kind === "closed"}
                onClick={() => void run("task_status_archive", { id: s.id }, `Статус «${s.title}» в архиве`)}
              >
                <Archive aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ol>
        <form
          className="mt-4 flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await run("task_status_save", { title }, "Статус добавлен")) setTitle("");
          }}
        >
          <label className="sr-only" htmlFor="new-task-status">
            Название нового статуса
          </label>
          <input id="new-task-status" className={INPUT} maxLength={40} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Новый статус" />
          <Button type="submit" disabled={busy || !title.trim()}>
            <Plus aria-hidden="true" /> Добавить
          </Button>
        </form>
      </Section>
      {archived.length > 0 && (
        <Section title="Архив">
          <ul className="divide-y text-sm">
            {archived.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2 py-2">
                <span className="truncate text-muted-foreground" title={s.title}>
                  {s.title}
                </span>
                <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void run("task_status_restore", { id: s.id }, `Статус «${s.title}» вернули`)}>
                  <ArchiveRestore aria-hidden="true" /> Вернуть
                </Button>
              </li>
            ))}
          </ul>
        </Section>
      )}
      <Modal open={renaming !== null} onOpenChange={(v) => !v && setRenaming(null)} title="Переименовать статус">
        {renaming && (
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await run("task_status_save", { id: renaming.id, title: renameTitle }, "Статус переименован")) setRenaming(null);
            }}
          >
            <label className="sr-only" htmlFor="rename-task-status">
              Название статуса
            </label>
            <input id="rename-task-status" className={INPUT} maxLength={40} value={renameTitle} onChange={(e) => setRenameTitle(e.target.value)} />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setRenaming(null)}>
                Отмена
              </Button>
              <Button type="submit" disabled={busy || !renameTitle.trim()}>
                Сохранить
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

// --- Корзина (admin) ---------------------------------------------------------------------------------------

export function StudioTrash() {
  const fetcher = useCallback(() => studioGet<{ clients: Client[]; deals: Deal[] }>("trash"), []);
  const { data, error, load } = useLoad(fetcher);
  const [busy, setBusy] = useState(false);

  async function restore(action: string, id: number, name: string) {
    setBusy(true);
    try {
      await studioPost(action, { id });
      toast({ title: `«${name}» вернули` });
      load();
    } catch (err) {
      toast({ title: "Не вернулось", description: errText(err), tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!data) return <Loading />;
  if (!data.clients.length && !data.deals.length) return <Empty>Корзина пуста.</Empty>;
  return (
    <div className="space-y-4">
      {[
        { title: "Клиенты", items: data.clients.map((c) => ({ id: c.id, name: c.name, sub: "", at: c.deleted_at })), action: "client_restore" },
        { title: "Сделки", items: data.deals.map((d) => ({ id: d.id, name: d.title, sub: d.client_name ?? "", at: d.deleted_at })), action: "deal_restore" },
      ].map(
        (block) =>
          block.items.length > 0 && (
            <Section key={block.title} title={block.title}>
              <ul className="divide-y text-sm">
                {block.items.map((it) => (
                  <li key={it.id} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0">
                      <span className="block truncate font-medium" title={it.name}>{it.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {it.sub && `${it.sub} · `}удалено {formatDateTime(it.at)}
                      </span>
                    </span>
                    <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => restore(block.action, it.id, it.name)}>
                      <RotateCcw aria-hidden="true" /> Вернуть
                    </Button>
                  </li>
                ))}
              </ul>
            </Section>
          ),
      )}
    </div>
  );
}

// --- Журнал (admin) ----------------------------------------------------------------------------------------

const ENTITY_LABELS: Record<string, string> = { task: "Задача", client: "Клиент", deal: "Сделка", stage: "Этап", roles: "Роли", studio: "Студия" };

function changes(row: AuditRow) {
  const obj = row.after ?? row.before ?? {};
  return Object.keys(obj)
    .map((k) => `${FIELD_LABELS[k] ?? k}: ${JSON.stringify(row.before?.[k] ?? null)} → ${JSON.stringify(row.after?.[k] ?? null)}`)
    .join("; ");
}

export function StudioJournal({ params, onParams }: { params: Record<string, string>; onParams: (p: Record<string, string>) => void }) {
  const page = Number(params.page) || 1;
  const entity = params.entity ?? "";
  const action = params.action ?? "";
  const fetcher = useCallback(() => studioGet<{ total: number; page: number; pageSize: number; rows: AuditRow[] }>("audit", { page, entity, action }), [page, entity, action]);
  const { data, error, load } = useLoad(fetcher);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <label className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Запись</span>
          <select className={`${INPUT} w-auto`} value={entity} onChange={(e) => onParams({ entity: e.target.value, action, page: "" })}>
            <option value="">Все</option>
            {Object.entries(ENTITY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Действие</span>
          <select className={`${INPUT} w-auto`} value={action} onChange={(e) => onParams({ entity, action: e.target.value, page: "" })}>
            <option value="">Все</option>
            {Object.entries(ACTION_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error ? (
        <ErrorState error={error} onRetry={load} />
      ) : !data ? (
        <Loading />
      ) : data.rows.length === 0 ? (
        <Empty>Записей нет.</Empty>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border bg-card">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="border-b text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Когда</th>
                  <th className="px-3 py-2 font-medium">Кто</th>
                  <th className="px-3 py-2 font-medium">Что</th>
                  <th className="px-3 py-2 font-medium">Изменения</th>
                  <th className="px-3 py-2 font-medium">IP</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.id} className="border-b align-top last:border-0">
                    <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">{formatDateTime(r.at)}</td>
                    <td className="px-3 py-2">
                      {r.actor}
                      <span className="block text-xs text-muted-foreground">{r.actor_role}</span>
                    </td>
                    <td className="px-3 py-2">
                      {ACTION_LABELS[r.action] ?? r.action} · {ENTITY_LABELS[r.entity] ?? r.entity}
                      {r.entity_id ? ` №${r.entity_id}` : ""}
                    </td>
                    <td className="max-w-md break-words px-3 py-2 text-xs text-muted-foreground">{changes(r)}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-xs tabular-nums text-muted-foreground">{r.ip ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={data.page} total={data.total} size={data.pageSize} onPage={(p) => onParams({ entity, action, page: String(p) })} />
        </>
      )}
    </div>
  );
}
