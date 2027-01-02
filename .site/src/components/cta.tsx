import { Check, ChevronDown } from "lucide-react";
import { auditPitch, type LeadOfferId } from "@/lib/lead-offers";
import { ConsultationButton } from "./booking-modal";
import { Container, Eyebrow, Section } from "./container";
import { HeroSiteForm } from "./hero-site-form";
import { LeadForm } from "./lead-form";

const BENEFITS = ["Оценка техники, SEO и GEO", "Список правок по важности", "История проверок в кабинете"];

/**
 * Нижний блок каждой страницы: аудит сайта с регистрацией в личном кабинете (02.01.2027; раньше — форма заявки).
 * Заголовок — под тему страницы. Форма заявки осталась под кнопкой: для тех, у кого сайта ещё нет.
 */
export function Cta({ offer = "site", siteUrl, defaultTask }: { offer?: LeadOfferId; siteUrl?: string; defaultTask?: string }) {
  const pitch = auditPitch(offer);
  return (
    <Section id="lead" className="hero scroll-mt-14 border-t">
      <div className="hero-bg" aria-hidden="true"><div className="hero-glow" /></div>
      <Container className="flex max-w-3xl flex-col items-center text-center">
        <Eyebrow className="text-brand">Бесплатный аудит в личном кабинете</Eyebrow>
        <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{pitch.title}</h2>
        <p className="mt-4 max-w-2xl text-muted-foreground text-balance">{pitch.text}</p>
        <HeroSiteForm compact animated={false} defaultValue={siteUrl} buttonLabel="Получить аудит" />
        <ul className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
          {BENEFITS.map((b) => <li key={b} className="inline-flex items-center gap-1.5"><Check className="size-4 text-brand" aria-hidden="true" />{b}</li>)}
        </ul>
        <p className="mt-3 text-sm text-muted-foreground">Вход по коду из Telegram или почты, без пароля. <a href="/geo-audit/" className="underline underline-offset-4 hover:text-foreground">Что проверяет аудит</a></p>

        <details className="group mt-8 w-full border-t pt-5">
          <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-sm font-medium hover:text-brand [&::-webkit-details-marker]:hidden">
            Сайта ещё нет? Опишите задачу <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <LeadForm offer={offer} defaultTask={defaultTask} compact className="mt-5 text-left" />
        </details>
        <ConsultationButton variant="link" className="mt-2">Или забронируйте звонок на 30 минут</ConsultationButton>
      </Container>
    </Section>
  );
}
