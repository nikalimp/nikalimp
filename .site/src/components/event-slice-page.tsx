import Link from "next/link";
import { notFound } from "next/navigation";
import {
  EVENT_COUNTRIES,
  EVENT_SLICES,
  MONTHS_RU,
  getEventSlice,
  getEventsBySlice,
  type EventSlice,
} from "@/lib/events";
import { site } from "@/lib/site";
import { Container, Section } from "@/components/container";
import { Cta } from "@/components/cta";
import { InlineAuditStrip } from "@/components/inline-audit-strip";
import { JsonLd } from "@/components/json-ld";
import { EventsCalendar } from "@/components/events-calendar";
import { breadcrumbs, faqSchema, graph } from "@/lib/schema";

export function EventSlicePage({ slug }: { slug: EventSlice["slug"] }) {
  const slice = getEventSlice(slug);
  if (!slice) notFound();

  const items = getEventsBySlice(slug);
  const url = `/events/${slice.slug}/`;
  const countriesInSlice = EVENT_COUNTRIES.filter((c) => items.some((e) => e.country === c));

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
            name: slice.h1,
            description: slice.description,
            url: `${site.url}${url}`,
            inLanguage: "ru-RU",
          },
          {
            "@type": "ItemList",
            name: slice.h1,
            url: `${site.url}${url}`,
            numberOfItems: items.length,
            itemListElement: items.map((e, i) => ({
              "@type": "ListItem",
              position: i + 1,
              name: e.title,
              url: `${site.url}/events/${e.slug}/`,
            })),
          },
          faqSchema(slice.faq),
          breadcrumbs([
            { name: "Главная", path: "/" },
            { name: "Библиотеки", path: "/libraries/" },
            { name: "Календарь мероприятий", path: "/events/" },
            { name: slice.shortLabel, path: url },
          ]),
        )}
      />
      <Section className="pt-12">
        <Container>
          <nav aria-label="Хлебные крошки" className="mb-6 text-center text-sm text-muted-foreground">
            <Link href="/" className="hover:text-foreground">Главная</Link> /{" "}
            <Link href="/libraries/" className="hover:text-foreground">Библиотеки</Link> /{" "}
            <Link href="/events/" className="hover:text-foreground">Календарь мероприятий</Link>
          </nav>

          <h1 className="mx-auto max-w-3xl text-balance text-center text-3xl font-semibold tracking-tight sm:text-4xl">
            {slice.h1}
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-center text-lg text-muted-foreground">
            {slice.intro}
          </p>

          <nav
            aria-label="Разделы календаря мероприятий"
            className="mx-auto mt-6 flex max-w-3xl flex-wrap items-center justify-center gap-2 text-xs"
          >
            <Link
              href="/events/"
              className="rounded-full border bg-background px-3 py-1.5 font-medium text-muted-foreground transition-colors hover:border-brand/40 hover:text-foreground"
            >
              Весь календарь
            </Link>
            {EVENT_SLICES.map((s) => (
              <Link
                key={s.slug}
                href={`/events/${s.slug}/`}
                aria-current={s.slug === slice.slug ? "page" : undefined}
                className={`rounded-full border px-3 py-1.5 font-medium transition-colors ${
                  s.slug === slice.slug
                    ? "border-brand bg-brand-bg text-brand"
                    : "bg-background text-muted-foreground hover:border-brand/40 hover:text-foreground"
                }`}
              >
                {s.shortLabel}
              </Link>
            ))}
          </nav>

          <EventsCalendar
            items={cards}
            categories={[slice.category]}
            countries={countriesInSlice}
            months={MONTHS_RU}
          />

          <div className="mx-auto mt-14 max-w-3xl">
            <InlineAuditStrip
              eyebrow="Бесплатный SEO-аудит через личный кабинет"
              title="Проверьте сайт вашего проекта или мероприятия в ЛК"
              text="Введите адрес сайта — личный кабинет за минуту проверит индексацию, скорость, разметку Event и Schema.org и видимость в ответах ChatGPT и Алисы AI."
              buttonLabel="Проверить в ЛК"
            />
          </div>

          <div className="mx-auto mt-16 max-w-3xl space-y-6">
            <h2 className="text-2xl font-semibold tracking-tight">{slice.guideTitle}</h2>
            <div className="prose-site">
              <p>{slice.guideLead}</p>
              <ul>
                {slice.guidePoints.map((pt) => (
                  <li key={pt.title}>
                    <strong>{pt.title}</strong> {pt.text}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mx-auto mt-14 max-w-3xl">
            <h2 className="text-2xl font-semibold tracking-tight">Частые вопросы</h2>
            <div className="mt-4 divide-y rounded-xl border">
              {slice.faq.map((f) => (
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
