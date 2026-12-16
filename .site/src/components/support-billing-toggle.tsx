"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { offers, support } from "@/lib/offers";
import { cn } from "@/lib/utils";

type Period = "year" | "month";

type Props = {
  compact?: boolean;
  className?: string;
};

export function SupportBillingToggle({ compact = false, className = "" }: Props) {
  const [period, setPeriod] = useState<Period>("year");
  const isYear = period === "year";

  return (
    <div className={cn("rounded-xl border border-brand/40 bg-brand-bg p-5 text-left", className)}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Период оплаты администрирования"
          className="inline-flex w-fit items-center rounded-lg border bg-background p-1"
        >
          <button
            type="button"
            aria-pressed={!isYear}
            onClick={() => setPeriod("month")}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              !isYear ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
            )}
          >
            Помесячно
          </button>
          <button
            type="button"
            aria-pressed={isYear}
            onClick={() => setPeriod("year")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              isYear ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <span>За год</span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-xs font-medium",
                isYear ? "bg-brand text-primary-foreground" : "bg-brand-bg text-brand",
              )}
            >
              −20 000 ₽
            </span>
          </button>
        </div>

        <div className="sm:text-right">
          <p className="flex flex-wrap items-baseline gap-x-2.5 text-2xl font-semibold tracking-tight tabular-nums sm:justify-end">
            {isYear ? (
              <>
                <span>{support.price}</span>
                <s className="text-base font-normal text-muted-foreground decoration-2">{support.monthlyYearlyTotal}</s>
              </>
            ) : (
              <span>{support.monthlyPrice}</span>
            )}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {isYear
              ? `${support.yearlySaving} при оплате за год вместо ${support.monthlyPrice}`
              : `Ежемесячная подписка · при оплате за год — ${support.shortPrice} (${support.yearlySaving.toLowerCase()})`}
          </p>
        </div>
      </div>

      {!compact && (
        <ul className="mt-4 grid gap-2 border-t border-brand/20 pt-4 text-sm sm:grid-cols-2">
          <li className="flex items-start gap-2">
            <Check className="mt-0.5 size-4 shrink-0 text-brand" />
            <span>Мониторинг 24/7, SSL, домен и резервные копии</span>
          </li>
          <li className="flex items-start gap-2">
            <Check className="mt-0.5 size-4 shrink-0 text-brand" />
            <span>Ежемесячный отчёт по SEO, GEO и заявкам в кабинете</span>
          </li>
          <li className="flex items-start gap-2">
            <Check className="mt-0.5 size-4 shrink-0 text-brand" />
            <span>Внедрение новых инструментов и обновлений стандарта</span>
          </li>
          <li className="flex items-start gap-2">
            <Check className="mt-0.5 size-4 shrink-0 text-brand" />
            <span>2 итерации правок в год без отдельной сметы</span>
          </li>
        </ul>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-brand/20 pt-3 text-xs text-muted-foreground">
        <span>
          Первый год администрирования включён в бандл с новым сайтом за {offers.bundle.price}
        </span>
        {compact && (
          <Link href="/services/website-support/" className="inline-flex items-center gap-1 font-medium text-brand hover:underline">
            Подробнее об администрировании <ArrowRight className="size-3.5" />
          </Link>
        )}
      </div>
    </div>
  );
}
