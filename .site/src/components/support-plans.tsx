import Link from "next/link";
import { ArrowRight, Calendar, Check } from "lucide-react";
import { ConsultationButton } from "@/components/booking-modal";
import { offers, support } from "@/lib/offers";
import { cn } from "@/lib/utils";

const INCLUDED = [
  "Мониторинг 24/7, SSL, домен и резервные копии",
  "Отчёт по SEO, GEO и заявкам в кабинете",
  "Новые инструменты и обновления стандарта",
  "2 итерации правок в год без отдельной сметы",
];

const PLANS = [
  { title: "Помесячно", price: support.monthlyPrice, old: "", badge: "", note: "Платите раз в месяц, состав работ тот же" },
  { title: "За год", price: support.price, old: support.monthlyYearlyTotal, badge: support.yearlySaving, note: "Один платёж за 12 месяцев" },
];

/** Администрирование: две карточки оплаты и запись на созвон. Слоты — из общего календаря студии (api/booking.php). */
export function SupportPlans({ className, moreLink = false }: { className?: string; moreLink?: boolean }) {
  return (
    <div className={cn("text-left", className)}>
      <div className="grid gap-4 sm:grid-cols-2">
        {PLANS.map((p) => (
          <article key={p.title} className={cn("flex flex-col rounded-xl border p-6", p.badge ? "border-brand/40 bg-brand-bg" : "bg-background")}>
            <div className="flex min-h-6 items-center justify-between gap-2">
              <h3 className="font-semibold">{p.title}</h3>
              {p.badge && <span className="rounded-full bg-background px-2.5 py-0.5 text-xs font-medium text-brand">{p.badge}</span>}
            </div>
            <p className="mt-3 flex flex-wrap items-baseline gap-x-3 text-2xl font-semibold tracking-tight tabular-nums">
              {p.price}
              {p.old && <s className="text-base font-normal text-muted-foreground decoration-2">{p.old}</s>}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{p.note}</p>
            <ul className="mt-5 space-y-2 border-t pt-5 text-sm">
              {INCLUDED.map((x) => (
                <li key={x} className="flex items-start gap-2">
                  <Check className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
                  <span>{x}</span>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
      <div className="mt-6 flex flex-col items-center gap-3 text-center">
        <ConsultationButton size="lg">
          <Calendar aria-hidden="true" /> Забронировать звонок
        </ConsultationButton>
        <p className="text-sm text-muted-foreground">
          30 минут в Google Meet. Первый год администрирования уже входит в комплекс за {offers.bundle.price}.
        </p>
        {moreLink && (
          <Link href="/services/website-support/" className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline">
            Подробнее об администрировании <ArrowRight className="size-3.5" />
          </Link>
        )}
      </div>
    </div>
  );
}
