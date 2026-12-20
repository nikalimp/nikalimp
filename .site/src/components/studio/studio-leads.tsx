"use client";

// Входящие заявки с сайта, кабинета и записи на онлайн-консультацию.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Archive, Briefcase, CalendarClock, Check, ExternalLink, Inbox, RotateCcw, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import {
  formatDateTime,
  studioGet,
  studioPost,
  type Deal,
  type StudioBooking,
  type StudioLead,
  type StudioSignalStatus,
} from "@/lib/studio";
import { cn } from "@/lib/utils";
import { ErrorState, Loading } from "./studio-shared";

type LeadsPayload = {
  leads: StudioLead[];
  bookings: StudioBooking[];
  today: string;
};

type SectionTab = "leads" | "bookings";
type OfferKind = "all" | "site" | "cabinet" | "consultation" | "orders";

const OFFER_LABELS: Record<string, string> = {
  "account-signup": "Регистрация в\u00A0кабинете",
  "account-cart": "Заказ коллекций",
  "account-geo": "Запрос GEO-замера",
  "account-audit": "Запрос аудита",
  consultation: "Консультация",
  "backlog-idea": "Идея в\u00A0бэклог",
};

function offerLabel(offer: string): string {
  if (!offer) return "Форма на\u00A0сайте";
  return OFFER_LABELS[offer] ?? offer;
}

function offerKindOf(offer: string): Exclude<OfferKind, "all"> {
  if (offer === "consultation") return "consultation";
  if (offer === "account-cart") return "orders";
  if (offer.startsWith("account-")) return "cabinet";
  return "site";
}

function contactHref(contact: string): string | null {
  const c = contact.trim();
  if (/^@[A-Za-z][A-Za-z0-9_]{3,31}$/.test(c)) return `https://t.me/${c.slice(1)}`;
  if (/^https?:\/\//i.test(c)) return c;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c)) return `mailto:${c}`;
  return null;
}

function formatSlotDate(ymd: string): string {
  const [y, m, d] = ymd.split("-");
  return d && m && y ? `${d}.${m}.${y}` : ymd;
}

export function StudioLeads({ onOpenDeal }: { onOpenDeal: (dealId: number) => void }) {
  const [data, setData] = useState<LeadsPayload | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [section, setSection] = useState<SectionTab>("leads");
  const [status, setStatus] = useState<StudioSignalStatus>("new");
  const [kind, setKind] = useState<OfferKind>("all");
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    studioGet<LeadsPayload>("leads").then(setData).catch(setError);
  }, []);

  useEffect(load, [load]);

  const leads = data?.leads ?? [];
  const bookings = data?.bookings ?? [];
  const today = data?.today ?? "";

  const scopedLeads = useMemo(
    () => leads.filter((l) => kind === "all" || offerKindOf(l.offer) === kind),
    [leads, kind],
  );

  const leadCounts = useMemo(
    () => ({
      new: scopedLeads.filter((l) => l.status === "new").length,
      accepted: scopedLeads.filter((l) => l.status === "accepted").length,
      rejected: scopedLeads.filter((l) => l.status === "rejected").length,
    }),
    [scopedLeads],
  );

  const shownLeads = useMemo(() => scopedLeads.filter((l) => l.status === status), [scopedLeads, status]);

  const upcomingBookings = useMemo(() => bookings.filter((b) => b.date >= today).length, [bookings, today]);

  const setLeadStatus = useCallback(async (extId: string, next: StudioSignalStatus) => {
    setBusyId(extId);
    try {
      await studioPost("lead_status", { ext_id: extId, status: next });
      setData((prev) =>
        prev
          ? {
              ...prev,
              leads: prev.leads.map((l) => (l.ext_id === extId ? { ...l, status: next } : l)),
              bookings: prev.bookings.map((b) => (b.ext_id === extId ? { ...b, status: next } : b)),
            }
          : prev,
      );
    } catch (err) {
      toast({ title: err instanceof Error ? err.message : "Не\u00A0удалось обновить статус", tone: "error" });
    } finally {
      setBusyId((cur) => (cur === extId ? null : cur));
    }
  }, []);

  const convertToDeal = useCallback(
    async (extId: string, existingDealId: number | null) => {
      if (existingDealId) {
        onOpenDeal(existingDealId);
        return;
      }
      setBusyId(extId);
      try {
        const res = await studioPost<{ deal: Deal }>("lead_to_deal", { ext_id: extId });
        setData((prev) =>
          prev
            ? {
                ...prev,
                leads: prev.leads.map((l) =>
                  l.ext_id === extId ? { ...l, status: "accepted", deal_id: res.deal.id } : l,
                ),
                bookings: prev.bookings.map((b) =>
                  b.ext_id === extId ? { ...b, status: "accepted", deal_id: res.deal.id } : b,
                ),
              }
            : prev,
        );
        toast({ title: `Создана сделка «${res.deal.title}»`, tone: "success" });
        onOpenDeal(res.deal.id);
      } catch (err) {
        toast({ title: err instanceof Error ? err.message : "Не\u00A0удалось создать сделку", tone: "error" });
      } finally {
        setBusyId((cur) => (cur === extId ? null : cur));
      }
    },
    [onOpenDeal],
  );

  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!data) return <Loading />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 border-b pb-3">
        <div role="tablist" aria-label="Разделы заявок" className="inline-flex rounded-lg border bg-muted/40 p-0.5">
          <button
            type="button"
            role="tab"
            aria-selected={section === "leads"}
            onClick={() => setSection("leads")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors",
              section === "leads"
                ? "bg-background font-medium text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Inbox className="size-3.5" aria-hidden="true" />
            <span>Входящие заявки</span>
            <span className="text-xs tabular-nums text-muted-foreground">
              {leads.filter((l) => l.status === "new").length}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={section === "bookings"}
            onClick={() => setSection("bookings")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors",
              section === "bookings"
                ? "bg-background font-medium text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <CalendarClock className="size-3.5" aria-hidden="true" />
            <span>Консультации</span>
            <span className="text-xs tabular-nums text-muted-foreground">{upcomingBookings}</span>
          </button>
        </div>

        {section === "leads" && (
          <>
            <div role="tablist" aria-label="Статус заявок" className="inline-flex rounded-lg border bg-muted/40 p-0.5">
              {(
                [
                  { key: "new", label: "Новые" },
                  { key: "accepted", label: "В\u00A0работе" },
                  { key: "rejected", label: "Архив" },
                ] as const
              ).map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={status === t.key}
                  onClick={() => setStatus(t.key)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition-colors",
                    status === t.key
                      ? "bg-background font-medium text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span>{t.label}</span>
                  <span className="tabular-nums text-muted-foreground">{leadCounts[t.key]}</span>
                </button>
              ))}
            </div>

            <select
              aria-label="Тип заявки"
              value={kind}
              onChange={(e) => setKind(e.target.value as OfferKind)}
              className="h-8 rounded-md border bg-background px-2.5 text-xs"
            >
              <option value="all">Все источники</option>
              <option value="site">Формы сайта</option>
              <option value="cabinet">Кабинет</option>
              <option value="orders">Заказы коллекций</option>
              <option value="consultation">Консультации</option>
            </select>
          </>
        )}
      </div>

      {section === "leads" ? (
        !shownLeads.length ? (
          <div className="rounded-xl border border-dashed px-6 py-12 text-center text-sm text-muted-foreground">
            В\u00A0этом разделе пока нет заявок.
          </div>
        ) : (
          <ol aria-label="Список входящих заявок" className="space-y-3">
            {shownLeads.map((lead) => {
              const href = contactHref(lead.contact);
              const busy = busyId === lead.ext_id;
              return (
                <li key={lead.ext_id} className="rounded-xl border bg-card p-4">
                  <header className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <span className="text-sm font-semibold text-foreground">{lead.name || "Без имени"}</span>
                    {lead.contact &&
                      (href ? (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-brand hover:underline"
                        >
                          {lead.contact}
                        </a>
                      ) : (
                        <span className="font-medium text-foreground">{lead.contact}</span>
                      ))}
                    <span>· {formatDateTime(lead.ts)}</span>
                    <span className="ml-auto rounded-full border bg-muted/50 px-2 py-0.5 text-[11px] text-foreground">
                      {offerLabel(lead.offer)}
                    </span>
                  </header>

                  {lead.task && (
                    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
                      {lead.task}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      {lead.site && (
                        <a
                          href={/^https?:\/\//i.test(lead.site) ? lead.site : `https://${lead.site}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 hover:text-foreground hover:underline"
                        >
                          <ExternalLink className="size-3" aria-hidden="true" />
                          {lead.site}
                        </a>
                      )}
                      {lead.page && <span>Страница: {lead.page}</span>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {lead.status !== "accepted" && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => setLeadStatus(lead.ext_id, "accepted")}
                        >
                          <Check className="mr-1.5 size-3.5 text-emerald-600" aria-hidden="true" />
                          В\u00A0работу
                        </Button>
                      )}
                      {lead.status !== "rejected" && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => setLeadStatus(lead.ext_id, "rejected")}
                        >
                          <Archive className="mr-1.5 size-3.5" aria-hidden="true" />
                          В\u00A0архив
                        </Button>
                      )}
                      {lead.status !== "new" && (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() => setLeadStatus(lead.ext_id, "new")}
                        >
                          <RotateCcw className="mr-1.5 size-3.5" aria-hidden="true" />
                          В\u00A0новые
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="default"
                        disabled={busy}
                        onClick={() => convertToDeal(lead.ext_id, lead.deal_id)}
                      >
                        <Briefcase className="mr-1.5 size-3.5" aria-hidden="true" />
                        {lead.deal_id ? "Открыть сделку" : "В\u00A0сделку"}
                      </Button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )
      ) : !bookings.length ? (
        <div className="rounded-xl border border-dashed px-6 py-12 text-center text-sm text-muted-foreground">
          Записей на\u00A0консультацию пока нет.
        </div>
      ) : (
        <ol aria-label="Список записей на консультацию" className="space-y-3">
          {bookings.map((b) => {
            const upcoming = b.date >= today;
            const tgHref = contactHref(b.contact);
            const busy = busyId === b.ext_id;
            return (
              <li
                key={b.id}
                className={cn("rounded-xl border bg-card p-4", upcoming && "border-brand/40")}
              >
                <header className="mb-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
                  <span
                    className={cn(
                      "rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums",
                      upcoming ? "bg-brand/15 text-brand" : "bg-muted text-muted-foreground",
                    )}
                  >
                    {formatSlotDate(b.date)} · {b.slot}\u00A0МСК
                  </span>
                  <span className="text-sm font-semibold text-foreground">{b.name}</span>
                  {b.contact &&
                    (tgHref ? (
                      <a
                        href={tgHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-brand hover:underline"
                      >
                        {b.contact}
                      </a>
                    ) : (
                      <span>{b.contact}</span>
                    ))}
                  {b.email && (
                    <a href={`mailto:${b.email}`} className="hover:underline">
                      {b.email}
                    </a>
                  )}
                </header>

                {b.topic && <p className="text-sm leading-relaxed text-foreground">{b.topic}</p>}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                  <span className="text-xs text-muted-foreground">
                    Запись создана: {formatDateTime(b.created_at)}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {b.meet_url && (
                      <Button size="sm" variant="outline" asChild>
                        <a href={b.meet_url} target="_blank" rel="noopener noreferrer">
                          <Video className="mr-1.5 size-3.5" aria-hidden="true" />
                          Google Meet
                        </a>
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="default"
                      disabled={busy}
                      onClick={() => convertToDeal(b.ext_id, b.deal_id)}
                    >
                      <Briefcase className="mr-1.5 size-3.5" aria-hidden="true" />
                      {b.deal_id ? "Открыть сделку" : "В\u00A0сделку"}
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
