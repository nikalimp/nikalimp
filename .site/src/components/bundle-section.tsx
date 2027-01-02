import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { ConsultationButton } from "@/components/booking-modal";
import { Container, Eyebrow, Section } from "@/components/container";
import { Button } from "@/components/ui/button";
import { offers } from "@/lib/offers";

const b = offers.bundle;

/** Комплекс «Продвижение под ключ»: пять услуг на год и два способа оплаты — сразу или частями через банк-партнёра. */
export function BundleSection() {
  return (
    <Section id="sites" className="scroll-mt-14 border-t">
      <Container>
        <div className="mx-auto max-w-3xl text-center">
          <Eyebrow>Продвижение под ключ</Eyebrow>
          <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            Пять услуг, одна команда и год работы на ваш сайт
          </h2>
          <p className="mt-4 text-muted-foreground text-balance">
            Поиск и нейросети узнают о компании постепенно. Поэтому мы не сдаём сайт и не прощаемся, а весь год добавляем страницы, статьи и факты. Вместе услуги усиливают друг друга и стоят на 100 000 ₽ меньше, чем по отдельности.
          </p>
        </div>

        <div className="mt-10 overflow-hidden rounded-2xl border bg-background">
          <ol aria-label="Что входит в комплекс" className="divide-y">
            {b.items.map((x) => (
              <li key={x.title} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 px-5 py-4 sm:grid-cols-[6rem_1fr_auto] sm:items-center sm:px-6">
                <p className="col-span-2 font-mono text-xs font-semibold text-brand sm:col-span-1">{x.when}</p>
                <div>
                  <h3 className="font-semibold"><Link href={x.href} className="hover:text-brand">{x.title}</Link></h3>
                  <p className="mt-0.5 text-sm text-muted-foreground">{x.text}</p>
                </div>
                <p className="whitespace-nowrap tabular-nums text-muted-foreground">{x.price}</p>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t bg-card px-5 py-4 sm:px-6">
            <p className="text-muted-foreground">По отдельности <s className="tabular-nums decoration-2">{b.oldPrice}</s></p>
            <p className="font-semibold">Вместе <span className="tabular-nums">{b.price}</span> <span className="text-brand">· {b.saving.toLowerCase()}</span></p>
          </div>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <article className="flex flex-col rounded-2xl border bg-background p-6">
            <h3 className="text-lg font-semibold">Разовая оплата</h3>
            <p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums">{b.price}</p>
            <p className="mt-1 text-sm text-muted-foreground">Один платёж за весь год</p>
            <ul className="mt-5 flex-1 space-y-2 text-sm">
              {["Все пять услуг комплекса", "Цена зафиксирована в договоре на год", "Без банка и дополнительных анкет"].map((t) => (
                <li key={t} className="flex items-start gap-2"><Check className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />{t}</li>
              ))}
            </ul>
            <Button asChild size="lg" variant="outline" className="mt-6 w-full">
              <Link href="/brief/">Получить план и смету <ArrowRight /></Link>
            </Button>
          </article>

          <article className="border-beam flex flex-col rounded-2xl border border-brand/40 bg-brand-bg p-6">
            <h3 className="text-lg font-semibold">Подписка на год</h3>
            <p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums">от {b.monthlyPrice} <span className="text-base font-normal text-muted-foreground">в месяц</span></p>
            <p className="mt-1 text-sm text-muted-foreground">{b.months} платежей через рассрочку в банке-партнёре</p>
            <ul className="mt-5 flex-1 space-y-2 text-sm">
              {["Тот же состав: все пять услуг", "Начинаем сразу, платите частями", "Банк и его условия называем до договора"].map((t) => (
                <li key={t} className="flex items-start gap-2"><Check className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />{t}</li>
              ))}
            </ul>
            <ConsultationButton size="lg" className="mt-6 w-full">Обсудить подписку <ArrowRight /></ConsultationButton>
          </article>
        </div>
        <p className="mt-3 text-center text-xs text-muted-foreground">Рассрочку оформляет банк-партнёр. Решение и итоговый размер платежа зависят от банка.</p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-sm">
          <Link href={offers.website.href} className="text-muted-foreground underline underline-offset-4 hover:text-foreground">Нужен только сайт — {offers.website.price}</Link>
          <Link href="/services/" className="text-muted-foreground underline underline-offset-4 hover:text-foreground">Все услуги</Link>
        </div>
      </Container>
    </Section>
  );
}
