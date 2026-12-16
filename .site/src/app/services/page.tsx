import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { audit, services } from "@/lib/services";
import { site } from "@/lib/site";
import { Container, Eyebrow, Section } from "@/components/container";
import { Cta } from "@/components/cta";
import { ProcessSection } from "@/components/process-section";
import { SystemSection } from "@/components/system-section";
import { processAnswer, processSteps } from "@/lib/process";
import { ServiceCard } from "@/components/service-card";
import { JsonLd } from "@/components/json-ld";
import { breadcrumbs, faqSchema, graph, orgId } from "@/lib/schema";
import { offers, support } from "@/lib/offers";

const whom: Record<string, string> = {
  website: "Бизнесу, стартапам и экспертам: сайт под заявки из поиска и нейросетей",
  "content-factory": "Тем, у кого есть сайт, но блог не ведётся",
  collections: "Компаниям с широким спросом: глоссарии, каталоги, сравнения и базы знаний",
  consultation: "Руководителям и командам: разбор сайта, SEO/GEO и план на 90 дней",
  "web-service-development": "Продуктам и командам: кабинет, админка, дашборды",
  "ai-agents": "Бизнесу с потоком заявок и ручными отчётами",
  "telegram-bots": "Тем, чьи клиенты уже в Telegram: запись, заказы, оплата",
  "website-support": "Владельцам сайтов: мониторинг, отчёты и правки без программиста в штате",
  "website-analytics": "Бизнесу с рекламой и CRM: точный учёт заявок, UTM и трафика из ИИ",
};

const hubFaq = [
  { q: "Что выгоднее: брать услуги по отдельности или бандлом?", a: `Если нужен запуск с ростом на год, бандл стоит ${offers.bundle.price} вместо ${offers.bundle.oldPrice} (выгода 100 000 ₽). В него входят новый сайт (${offers.website.price}), администрирование на год (${support.shortPrice}), контент-завод (${offers.contentFactory.price}), коллекции (${offers.collections.price}) и консультация (${offers.consultation.price}).` },
  { q: "Что входит в цену нового сайта за 150 000 ₽?", a: `Спецификация, структура под спрос, эксклюзивный дизайн, разработка на Next.js, разметка Schema.org, llms.txt и запуск на хостинге в РФ. Отдельное администрирование стоит ${support.price}, а в бандле за ${offers.bundle.price} первый год уже включён.` },
  { q: "Работаете по договору?", a: "Да. Я работаю как самозанятый: этапы, сроки и цена фиксируются в договоре до старта, на каждую оплату — чек из «Мой налог»." },
  { q: "Можно подключить контент-завод или коллекции к готовому сайту?", a: "Да. Контент-завод и коллекции можно заказать отдельно к существующему сайту, а можно взять вместе с новым сайтом в бандле." },
];


export const metadata: Metadata = {
  title: "Услуги: сайты, администрирование, контент-завод, коллекции и ИИ",
  description: "Новый сайт под ключ за 150 000 ₽, бандл с годом роста за 250 000 ₽ вместо 350 000 ₽, администрирование, контент-завод, коллекции, консультации и веб-сервисы.",
  alternates: { canonical: "/services/" },
};

export default function Services() {
  return (
    <>
      <JsonLd
        data={graph(
          { "@type": "ItemList", name: "Услуги NikAlimp", itemListElement: services.map((s, i) => ({ "@type": "ListItem", position: i + 1, name: s.title, url: `${site.url}/services/${s.slug}/` })) },
          breadcrumbs([{ name: "Главная", path: "/" }, { name: "Услуги", path: "/services/" }]),
          faqSchema(hubFaq),
          {
            "@type": "HowTo",
            name: "Как проходит разработка сайта",
            description: processAnswer,
            url: `${site.url}/services/#process`,
            provider: { "@id": orgId },
            step: processSteps.map((st, i) => ({ "@type": "HowToStep", position: i + 1, name: st.title, text: `${st.what} Результат: ${st.result}`, url: `${site.url}/services/#step-${i + 1}` })),
          },
        )}
      />
      <Section className="pt-12">
        <Container>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl text-center mx-auto max-w-3xl text-balance">Услуги</h1>
          <p className="mt-3 max-w-2xl text-lg text-muted-foreground text-center mx-auto">Девять услуг под ключ: новый сайт, администрирование, контент-завод, коллекции, консультация, веб-сервисы, ИИ-агенты, Telegram-боты и аналитика.</p>
          <div className="border-beam mt-10 rounded-xl border border-brand/40 bg-brand-bg p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <span className="inline-block rounded-full bg-background px-2.5 py-0.5 text-xs font-medium text-brand">{offers.bundle.saving}</span>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight">{offers.bundle.title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">Пять ключевых продуктов в одном договоре — всё для запуска сайта и роста заявок на год.</p>
              </div>
              <div className="sm:text-right">
                <p className="flex flex-wrap items-baseline gap-x-3 text-2xl font-semibold tracking-tight tabular-nums sm:justify-end">
                  {offers.bundle.price}
                  <s className="text-base font-normal text-muted-foreground decoration-2">{offers.bundle.oldPrice}</s>
                </p>
                <Link href="/brief/" className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline">
                  Обсудить бандл <ArrowRight className="size-4" />
                </Link>
              </div>
            </div>
            <ul className="mt-5 grid gap-2.5 border-t border-brand/20 pt-4 text-sm sm:grid-cols-2 lg:grid-cols-5">
              {offers.bundle.items.map((item) => (
                <li key={item.title} className="flex items-start justify-between gap-2 rounded-lg bg-background/80 px-3 py-2">
                  <Link href={item.href} className="inline-flex items-center gap-1.5 font-medium hover:text-brand">
                    <Check className="size-3.5 shrink-0 text-brand" />
                    <span>{item.title}</span>
                  </Link>
                  <span className="shrink-0 tabular-nums text-muted-foreground">{item.price}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {services.map((s) => <ServiceCard key={s.slug} s={s} />)}
          </div>
          <Link href="/geo-audit/" className="card border-beam reveal group mt-12 flex flex-col gap-4 rounded-xl border border-brand/40 bg-brand-bg p-6 sm:flex-row sm:items-center">
            <div className="flex-1">
              <p className="text-xl font-semibold">GEO-аудит: что нейросети говорят о вашем бизнесе</p>
              <p className="mt-1 text-muted-foreground">5 нейросетей, 20+ запросов, конкуренты, источники и план на 90 дней.</p>
            </div>
            <div className="sm:text-right">
              <p className="text-lg font-semibold">{audit.price}</p>
            </div>
            <ArrowRight className="hidden size-5 text-brand transition-transform group-hover:translate-x-1 sm:block" />
          </Link>
          <div className="mt-12">
            <h2 className="mb-4 text-xl font-semibold tracking-tight">Услуги в сравнении</h2>
            <div className="overflow-x-auto rounded-xl border">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-muted/50 text-muted-foreground"><tr><th className="p-3 font-medium">Услуга</th><th className="p-3 font-medium">Кому</th><th className="p-3 font-medium">Цена</th><th className="p-3 font-medium">Срок</th></tr></thead>
                <tbody>
                  {services.map((s) => (
                    <tr key={s.slug} className="border-t align-top">
                      <td className="p-3 font-medium"><Link href={`/services/${s.slug}/`} className="hover:text-brand">{s.title}</Link></td>
                      <td className="p-3 text-muted-foreground">{whom[s.slug]}</td>
                      <td className="p-3 whitespace-nowrap">{s.prices[0]?.value}</td>
                      <td className="p-3 text-muted-foreground">{s.timeline.split(/(?<=\.)\s/)[0]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="mt-12 max-w-3xl">
            <h2 className="mb-4 text-xl font-semibold tracking-tight">Как устроена работа</h2>
            <ul className="grid gap-4 sm:grid-cols-2">
              <li><p className="font-medium">Спецификация до старта</p><p className="mt-1 text-sm text-muted-foreground">Страницы, тексты и функции фиксируем в документе, поэтому цена и срок известны заранее.</p></li>
              <li><p className="font-medium">Сайт для людей и нейросетей</p><p className="mt-1 text-sm text-muted-foreground">Весь текст в HTML, разметка Schema.org, llms.txt и доступ для AI-ботов — чтобы ChatGPT и Алиса понимали и советовали вас.</p></li>
              <li><p className="font-medium">Год администрирования сайта</p><p className="mt-1 text-sm text-muted-foreground">Ежемесячные отчёты, новые инструменты и две итерации правок в год. Отдельно — {support.price}, в бандле за {offers.bundle.price} первый год включён.</p></li>
              <li><p className="font-medium">Код и доступы — ваши</p><p className="mt-1 text-sm text-muted-foreground">Домен, хостинг, аналитика и репозиторий оформляются на вас, сайт можно передать любому разработчику.</p></li>
            </ul>
          </div>
          <div className="mt-12 max-w-3xl">
            <h2 className="mb-3 text-xl font-semibold tracking-tight">Как выбрать услугу</h2>
            <p className="text-muted-foreground">Если нужен новый сайт для бизнеса, стартапа или личного бренда — начните с услуги «Новый сайт» за {offers.website.price} или возьмите бандл за {offers.bundle.price}, куда сразу входят год администрирования, контент-завод, коллекции и консультация. Контент-завод и коллекции можно подключить и к уже готовому сайту. Если сначала нужен разбор и план для своей команды — выберите консультацию за {offers.consultation.price} или GEO-аудит. Для кабинетов, админок и автоматизации есть веб-сервисы, ИИ-агенты и Telegram-боты.</p>
          </div>
          <div className="mt-12 max-w-3xl">
            <h2 className="mb-4 text-xl font-semibold tracking-tight">Частые вопросы</h2>
            <div className="divide-y rounded-xl border">
              {hubFaq.map((f) => (
                <details key={f.q} className="group p-4">
                  <summary className="cursor-pointer list-none font-medium">{f.q}</summary>
                  <p className="mt-2 text-muted-foreground">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </Container>
      </Section>
      <ProcessSection />
      <SystemSection />
      <Cta />
    </>
  );
}
