"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, CalendarClock, RefreshCw, Search, Wallet } from "lucide-react";
import { studioGet } from "@/lib/studio";
import { cn } from "@/lib/utils";
import { ErrorState, Loading } from "./studio-shared";

type FinanceEntry = {
  id: number;
  date: string;
  amount: number;
  currency: string;
  rub: number;
  kind: "income" | "expense";
  counterparty: string;
  note: string;
  status: string;
};

type FinanceSub = {
  id: number;
  name: string;
  amount: number | null;
  currency: string;
  monthly_rub: number;
  period: string;
  next_date: string | null;
  note: string;
  income: boolean;
  project: string | null;
};

type FinanceData = {
  entries: FinanceEntry[];
  subs: FinanceSub[];
  rates: Record<string, number>;
  synced_at: string | null;
  totals: {
    income_received: number;
    income_pending: number;
    expense_paid: number;
    expense_pending: number;
    profit: number;
    subs_expense_month: number;
    subs_income_month: number;
  };
};

type Filter = "all" | "income" | "expense" | "pending";

const nf = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 });

function fmtRub(n: number, signed = false) {
  const abs = nf.format(Math.round(Math.abs(n) * 100) / 100);
  if (!signed) return `${n < 0 ? "−" : ""}${abs}\u00A0₽`;
  return n > 0 ? `+${abs}\u00A0₽` : n < 0 ? `−${abs}\u00A0₽` : `0\u00A0₽`;
}

function fmtAmount(amount: number | null, currency: string, kind?: "income" | "expense") {
  if (amount === null) return `?\u00A0${currency}`;
  const sign = kind === "income" ? "+" : kind === "expense" ? "−" : "";
  return `${sign}${nf.format(Math.round(amount * 100) / 100)}\u00A0${currency}`;
}

export function StudioFinance() {
  const [data, setData] = useState<FinanceData | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");

  const load = useCallback(() => {
    setError(null);
    studioGet<FinanceData>("finance").then(setData).catch(setError);
  }, []);

  useEffect(load, [load]);

  const filtered = useMemo(() => {
    if (!data) return [];
    const needle = q.trim().toLowerCase();
    return data.entries.filter((e) => {
      if (filter === "income" && e.kind !== "income") return false;
      if (filter === "expense" && e.kind !== "expense") return false;
      if (filter === "pending" && e.status !== "ждём" && e.status !== "к оплате") return false;
      if (!needle) return true;
      return (
        e.counterparty.toLowerCase().includes(needle) ||
        e.note.toLowerCase().includes(needle) ||
        e.date.includes(needle) ||
        e.status.toLowerCase().includes(needle)
      );
    });
  }, [data, filter, q]);

  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!data) return <Loading />;

  const t = data.totals;
  const syncedLabel = data.synced_at
    ? new Date(data.synced_at).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
    : "не синхронизировано";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            <Wallet className="size-5 text-brand" />
            Бухгалтерия
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Источник — <code className="rounded bg-muted px-1 py-0.5">Бухгалтерия.md</code> в NikitOS · Обновлено: {syncedLabel}
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-md border bg-card px-3 py-1.5 text-xs font-medium hover:bg-accent"
        >
          <RefreshCw className="size-3.5" />
          Обновить
        </button>
      </div>

      {/* Сводка */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Получено</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">{fmtRub(t.income_received, true)}</p>
          {t.income_pending > 0 && <p className="mt-1 text-xs text-muted-foreground">Ждём: {fmtRub(t.income_pending)}</p>}
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Оплачено расходов</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-rose-600 dark:text-rose-400">−{fmtRub(t.expense_paid)}</p>
          {t.expense_pending > 0 && <p className="mt-1 text-xs text-muted-foreground">К оплате: {fmtRub(t.expense_pending)}</p>}
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Чистая прибыль</p>
          <p className={cn("mt-1 text-2xl font-semibold tabular-nums", t.profit >= 0 ? "text-foreground" : "text-rose-600")}>
            {fmtRub(t.profit, true)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">По закрытым платежам</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Подписки в месяц</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">−{fmtRub(t.subs_expense_month)}</p>
          {t.subs_income_month > 0 && (
            <p className="mt-1 text-xs text-emerald-600 dark:text-emerald-400">Абонентки: +{fmtRub(t.subs_income_month)}/мес</p>
          )}
        </div>
      </div>

      {/* Оплаты */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Оплаты и расходы ({filtered.length})</h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-md border bg-card p-0.5 text-xs">
              {(
                [
                  ["all", "Все"],
                  ["income", "Доходы"],
                  ["expense", "Расходы"],
                  ["pending", "Ожидают"],
                ] as [Filter, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilter(id)}
                  className={cn(
                    "rounded px-2.5 py-1 transition-colors",
                    filter === id ? "bg-foreground text-background font-medium" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 size-3.5 text-muted-foreground" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Проект или комментарий..."
                className="h-7 rounded-md border bg-card pl-8 pr-2.5 text-xs outline-none focus:ring-2 focus:ring-brand"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border bg-card">
          {filtered.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">Записей пока нет.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Дата</th>
                  <th className="px-3 py-2 font-medium">Проект / контрагент</th>
                  <th className="px-3 py-2 font-medium">Комментарий</th>
                  <th className="px-3 py-2 text-right font-medium">Сумма</th>
                  <th className="px-3 py-2 font-medium">Статус</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map((e) => (
                  <tr key={e.id} className="hover:bg-muted/25">
                    <td className="whitespace-nowrap px-3 py-2 text-xs tabular-nums text-muted-foreground">{e.date}</td>
                    <td className="px-3 py-2 font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        {e.kind === "income" ? (
                          <ArrowDownLeft className="size-3.5 shrink-0 text-emerald-600" />
                        ) : (
                          <ArrowUpRight className="size-3.5 shrink-0 text-rose-500" />
                        )}
                        {e.counterparty}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">{e.note}</td>
                    <td
                      className={cn(
                        "whitespace-nowrap px-3 py-2 text-right font-medium tabular-nums",
                        e.kind === "income" ? "text-emerald-600 dark:text-emerald-400" : "text-foreground",
                      )}
                    >
                      <div>{fmtAmount(e.amount, e.currency, e.kind)}</div>
                      {e.currency !== "₽" && <div className="text-[11px] font-normal text-muted-foreground">≈ {fmtRub(e.rub)}</div>}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2">
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium",
                          e.status === "получено"
                            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                            : e.status === "оплачено"
                              ? "bg-muted text-muted-foreground"
                              : "bg-amber-500/15 text-amber-700 dark:text-amber-400",
                        )}
                      >
                        {e.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Подписки */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <CalendarClock className="size-4 text-muted-foreground" />
          Подписки и регулярные платежи ({data.subs.length})
        </h2>
        <div className="overflow-x-auto rounded-xl border bg-card">
          {data.subs.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">Подписок пока нет.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Сервис / абонентка</th>
                  <th className="px-3 py-2 font-medium">Следующая дата</th>
                  <th className="px-3 py-2 font-medium">Период</th>
                  <th className="px-3 py-2 text-right font-medium">Сумма</th>
                  <th className="px-3 py-2 font-medium">Заметка</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.subs.map((s) => (
                  <tr key={s.id} className="hover:bg-muted/25">
                    <td className="px-3 py-2 font-medium">
                      {s.name}
                      {s.project && <span className="ml-1.5 rounded bg-muted px-1.5 py-0.5 text-[11px] font-normal text-muted-foreground">{s.project}</span>}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-xs tabular-nums text-muted-foreground">{s.next_date ?? "—"}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-xs text-muted-foreground">{s.period}</td>
                    <td
                      className={cn(
                        "whitespace-nowrap px-3 py-2 text-right font-medium tabular-nums",
                        s.income ? "text-emerald-600 dark:text-emerald-400" : "text-foreground",
                      )}
                    >
                      {fmtAmount(s.amount, s.currency, s.income ? "income" : undefined)}
                    </td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">{s.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
