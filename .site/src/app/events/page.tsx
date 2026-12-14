import type { Metadata } from "next";
import Link from "next/link";
import { EVENT_CATEGORIES, EVENT_COUNTRIES, EVENT_SLICES, MONTHS_RU, getEvents } from "@/lib/events";
import { site } from "@/lib/site";
import { metaDesc, metaTitle } from "@/lib/utils";
import { Container, Section } from "@/components/container";
import { Cta } from "@/components/cta";
import { InlineAuditStrip } from "@/components/inline-audit-strip";
import { JsonLd } from "@/components/json-ld";
import { EventsCalendar } from "@/components/events-calendar";
import { faqSchema, graph } from "@/lib/schema";

export const metadata: Metadata = {
  title: metaTitle("Календарь IT и маркетинг-мероприятий России и СНГ"),
  description: metaDesc("Календарь IT-конференций, форумов по маркетингу, SEO, ИИ и хакатонов в России и СНГ на весь год: даты по месяцам, города, цены билетов и призовые фонды."),
  alternates: { canonical: "/events/" },
};

const faq = [
  {
    q: "Какие главные IT-конференции проходят в России и СНГ?",
    a: "Крупнейшие инженерные площадки — HighLoad++, HolyJS, Heisenbug, DevOpsConf, TeamLead Conf в Москве, DUMP в Екатеринбурге, CodeFest в Новосибирске, «Стачка» в Ульяновске и Kolesa Conf в Алматы.",
  },
  {
    q: "На какие конференции ехать за маркетингом, SEO и рекламой?",
    a: "По поисковому маркетингу лидируют Baltic Digital Days в Калининграде и Optimization в Москве. По трафику и соцсетям — Суровый Питерский Форум, по интернет-бизнесу и e-commerce — РИФ, ECOM Expo, «Диджитал Оттепель» и НРФ.",
  },
  {
    q: "Есть ли в календаре бесплатные хакатоны с призовым фондом?",
    a: "Да, отметьте фильтр «Бесплатные» или вкладку «Хакатоны». Участие без взноса открыто в «Лидерах цифровой трансформации», «Цифровом прорыве», Yandex Cup, MORE.Tech от ВТБ, True Tech Hack от МТС и хакатонах Т-Банка.",
  },
  {
    q: "Как добавить конференцию или уточнить даты на следующий сезон?",
    a: "Напишите в Telegram и пришлите ссылку на официальный сайт события, даты, город и стоимость билетов. Проверим программу и обновим карточку в календаре.",
  },
];

export default function EventsPage() {
  const items = getEvents();
  const cards = items.map((e) => ({
    slug: e.slug,
    name: e.name,
    title: e.title,
    short: e.short,
    category: e.category,
    country: e.country,
    city: e.city,
    format: e.format,
    month: e.month,
    startDate: e.startDate,
    endDate: e.endDate,
    datesLabel: e.datesLabel,
    datePrecision: e.datePrecision,
    price: e.price,
    isFree: e.isFree,
    scale: e.scale,
    organizer: e.organizer,
    prizePool: e.prizePool,
    topics: e.topics,
  }));

  return (
    <>
      <JsonLd
        data={graph(
          {
            "@type": "CollectionPage",
            name: "Календарь IT- и маркетинг-мероприятий России и СНГ",
            description: metadata.description,
            url: `${site.url}/events/`,
            inLanguage: "ru-RU",
          },
          {
            "@type": "ItemList",
            name: "IT-конференции, форумы по маркетингу и хакатоны России и СНГ",
            url: `${site.url}/events/`,
            numberOfItems: items.length,
            itemListElement: items.map((e, i) => ({
              "@type": "ListItem",
              position: i + 1,
              name: e.title,
              url: `${site.url}/events/${e.slug}/`,
            })),
          },
          faqSchema(faq),
        )}
      />
      <Section className="pt-12">
        <Container>
          <h1 className="mx-auto max-w-3xl text-balance text-center text-3xl font-semibold tracking-tight sm:text-4xl">
            Календарь IT- и маркетинг-мероприятий России и СНГ
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-center text-lg text-muted-foreground">
            {items.length} ключевых конференций, форумов и хакатонов на 12 месяцев: разработка, маркетинг, SEO, ИИ и продукты в России, Казахстане, Беларуси, Узбекистане и Армении. Фильтруйте по месяцу, стране, формату и цене.
          </p>

          <nav
            aria-label="Тематические подборки мероприятий"
            className="mx-auto mt-6 flex max-w-3xl flex-wrap items-center justify-center gap-2 text-xs"
          >
            {EVENT_SLICES.map((s) => (
              <Link
                key={s.slug}
                href={`/events/${s.slug}/`}
                className="rounded-full border bg-card px-3 py-1.5 font-medium text-muted-foreground transition-colors hover:border-brand/40 hover:text-brand"
              >
                {s.shortLabel} →
              </Link>
            ))}
          </nav>

          <EventsCalendar
            items={cards}
            categories={EVENT_CATEGORIES}
            countries={EVENT_COUNTRIES}
            months={MONTHS_RU}
          />

          <div className="mx-auto mt-14 max-w-3xl">
            <InlineAuditStrip
              eyebrow="Бесплатный SEO-аудит через личный кабинет"
              title="Проверьте сайт конференции, агентства или IT-продукта в ЛК"
              text="Введите домен — личный кабинет за минуту проверит индексацию, скорость, разметку Event и Schema.org, мета-теги и видимость для ChatGPT и Алисы AI."
              buttonLabel="Проверить в ЛК"
            />
          </div>

          <div className="mx-auto mt-16 max-w-3xl space-y-6">
            <h2 className="text-2xl font-semibold tracking-tight">Как спланировать год конференций и хакатонов</h2>
            <div className="prose-site">
              <p>
                Сезон деловых и инженерных событий в России и СНГ делится на два пика: весенний (март–июнь) и осенний (сентябрь–ноябрь). Чтобы не переплачивать за билеты и командировки, планируйте поездки по трём правилам.
              </p>
              <ul>
                <li>
                  <strong>Бронируйте ранние билеты за 3⁠–⁠4 месяца.</strong> У крупных площадок вроде HighLoad++, HolyJS и Сурового Питерского Форума цена на старте продаж ниже финальной на 30⁠–⁠45 %.
                </li>
                <li>
                  <strong>Разделяйте цели команды.</strong> Инженерам и тимлидам дают пользу хардкорные треки (HighLoad++, Heisenbug, DevOpsConf, DUMP). Маркетологам и собственникам окупаются площадки с клиентами и кейсами (Baltic Digital Days, Optimization, ECOM Expo, РИФ).
                </li>
                <li>
                  <strong>Используйте хакатоны для найма и проверки гипотез.</strong> Крупные чемпионаты («Лидеры цифровой трансформации», «Цифровой прорыв», Yandex Cup, True Tech Hack) бесплатны для участников, дают призовой фонд и прямой выход на заказчиков.
                </li>
              </ul>
            </div>
          </div>

          <div className="mx-auto mt-14 max-w-3xl">
            <h2 className="text-2xl font-semibold tracking-tight">Частые вопросы</h2>
            <div className="mt-4 divide-y rounded-xl border">
              {faq.map((f) => (
                <details key={f.q} className="group px-5 py-4">
                  <summary className="cursor-pointer font-medium">{f.q}</summary>
                  <p className="mt-2 text-muted-foreground">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </Container>
      </Section>
      <Cta offer="seo" />
    </>
  );
}
