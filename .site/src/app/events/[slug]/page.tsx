import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Banknote,
  Building2,
  CalendarDays,
  ExternalLink,
  MapPin,
  Trophy,
  Users,
} from "lucide-react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  eventAttendanceMode,
  eventHost,
  getEvent,
  getEvents,
  monthName,
  sliceForCategory,
} from "@/lib/events";
import { linkTerms } from "@/lib/glossary";
import { site } from "@/lib/site";
import { metaDesc, metaTitle } from "@/lib/utils";
import { Container, Section } from "@/components/container";
import { Cta } from "@/components/cta";
import { InlineAuditStrip } from "@/components/inline-audit-strip";
import { JsonLd } from "@/components/json-ld";
import { EventIcsButton } from "@/components/event-ics-button";
import { breadcrumbs, faqSchema, graph, orgId, personId } from "@/lib/schema";

export function generateStaticParams() {
  const all = getEvents();
  return all.length ? all.map((e) => ({ slug: e.slug })) : [{ slug: "none" }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const e = getEvent(slug);
  if (!e) return {};
  return {
    title: metaTitle(e.seoTitle ?? e.title),
    description: metaDesc(e.description),
    alternates: { canonical: `/events/${e.slug}/` },
    openGraph: {
      type: "article",
      title: e.title,
      description: metaDesc(e.description),
      publishedTime: e.date,
      modifiedTime: e.updated ?? e.date,
    },
  };
}

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const e = getEvent(slug);
  if (!e) notFound();

  const all = getEvents();
  const related = e.related
    .map((s) => all.find((x) => x.slug === s))
    .filter((x): x is NonNullable<typeof x> => !!x);
  const url = `/events/${e.slug}/`;
  const host = eventHost(e.website);
  const categorySlice = sliceForCategory(e.category);
  const locationText =
    e.country === "Онлайн / СНГ" ? e.city : `${e.country}, ${e.city}`;

  const schemaLocation =
    e.format === "Онлайн"
      ? { "@type": "VirtualLocation", url: e.website || `${site.url}${url}` }
      : {
          "@type": "Place",
          name: `${e.city}, ${e.country}`,
          address: {
            "@type": "PostalAddress",
            addressLocality: e.city,
            addressCountry: e.country,
          },
        };

  return (
    <>
      <JsonLd
        data={graph(
          {
            "@type": "Event",
            name: e.name,
            description: e.description,
            startDate: e.startDate,
            endDate: e.endDate,
            eventStatus: "https://schema.org/EventScheduled",
            eventAttendanceMode: eventAttendanceMode(e.format),
            location: schemaLocation,
            url: `${site.url}${url}`,
            inLanguage: "ru-RU",
            ...(e.organizer
              ? {
                  organizer: {
                    "@type": "Organization",
                    name: e.organizer,
                    ...(e.website ? { url: e.website } : {}),
                  },
                }
              : {}),
            offers: {
              "@type": "Offer",
              url: e.website || `${site.url}${url}`,
              ...(e.isFree ? { price: "0", priceCurrency: "RUB" } : {}),
              availability: "https://schema.org/InStock",
            },
          },
          {
            "@type": "Article",
            headline: e.title,
            description: e.description,
            datePublished: e.date,
            dateModified: e.updated ?? e.date,
            inLanguage: "ru-RU",
            url: `${site.url}${url}`,
            mainEntityOfPage: `${site.url}${url}`,
            author: { "@id": personId },
            publisher: { "@id": orgId },
          },
          ...(e.faq.length ? [faqSchema(e.faq)] : []),
          breadcrumbs([
            { name: "Главная", path: "/" },
            { name: "Библиотеки", path: "/libraries/" },
            { name: "Календарь мероприятий", path: "/events/" },
            { name: e.name, path: url },
          ]),
        )}
      />
      <Section className="pt-12">
        <Container className="max-w-4xl">
          <nav
            aria-label="Хлебные крошки"
            className="mb-6 text-center text-sm text-muted-foreground"
          >
            <Link href="/" className="hover:text-foreground">
              Главная
            </Link>{" "}
            /{" "}
            <Link href="/libraries/" className="hover:text-foreground">
              Библиотеки
            </Link>{" "}
            /{" "}
            <Link href="/events/" className="hover:text-foreground">
              Календарь мероприятий
            </Link>
          </nav>

          <p className="text-center font-mono text-xs uppercase tracking-wider text-brand">
            {categorySlice ? (
              <Link href={`/events/${categorySlice.slug}/`} className="hover:underline">
                {e.category}
              </Link>
            ) : (
              e.category
            )}{" "}
            · {monthName(e.month)} · {e.format}
          </p>
          <h1 className="mx-auto mt-2 max-w-3xl text-balance text-center text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
            {e.title}
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-center text-base text-muted-foreground">
            {e.short}
          </p>

          <div className="mx-auto mt-8 grid max-w-3xl gap-4 rounded-xl border bg-card p-5 sm:grid-cols-2">
            <div>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <CalendarDays
                  className="size-3.5 text-brand"
                  aria-hidden="true"
                />
                Даты и сезон
              </p>
              <p className="mt-1 text-sm font-medium">{e.datesLabel}</p>
              {e.datePrecision === "typical" && (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Ежегодное окно; точные дни уточняйте на сайте организатора
                </p>
              )}
            </div>

            <div>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <MapPin className="size-3.5 text-brand" aria-hidden="true" />
                Локация и формат
              </p>
              <p className="mt-1 text-sm font-medium">
                {locationText} ({e.format})
              </p>
            </div>

            <div>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Banknote className="size-3.5 text-brand" aria-hidden="true" />
                Стоимость участия
              </p>
              <p className="mt-1 text-sm font-medium">{e.price}</p>
            </div>

            <div>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Users className="size-3.5 text-brand" aria-hidden="true" />
                Организатор и масштаб
              </p>
              <p className="mt-1 text-sm font-medium">
                {e.organizer}
                {e.scale ? ` · ${e.scale}` : ""}
              </p>
            </div>

            {e.prizePool && (
              <div className="sm:col-span-2">
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Trophy className="size-3.5 text-brand" aria-hidden="true" />
                  Призовой фонд
                </p>
                <p className="mt-1 text-sm font-medium">{e.prizePool}</p>
              </div>
            )}

            {e.audience && (
              <div className="sm:col-span-2">
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Building2
                    className="size-3.5 text-brand"
                    aria-hidden="true"
                  />
                  Аудитория
                </p>
                <p className="mt-1 text-sm">{e.audience}</p>
              </div>
            )}

            {e.topics.length > 0 && (
              <div className="sm:col-span-2">
                <p className="text-xs text-muted-foreground">Ключевые темы</p>
                <p className="mt-2 flex flex-wrap gap-1.5">
                  {e.topics.map((t) => (
                    <span
                      key={t}
                      className="rounded-full border bg-background px-2.5 py-0.5 text-xs"
                    >
                      {t}
                    </span>
                  ))}
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3 sm:col-span-2">
              {e.website ? (
                <a
                  href={e.website}
                  target="_blank"
                  rel="noopener nofollow"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline"
                >
                  Официальный сайт: {host}
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              ) : (
                <span />
              )}
              <EventIcsButton
                name={e.name}
                startDate={e.startDate}
                endDate={e.endDate}
                location={locationText}
                description={e.short}
                url={`${site.url}${url}`}
                slug={e.slug}
              />
            </div>
          </div>

          <article className="prose-site mx-auto mt-10 max-w-3xl">
            <Markdown remarkPlugins={[remarkGfm]}>{linkTerms(e.body)}</Markdown>
          </article>

          <div className="mx-auto max-w-3xl">
            <InlineAuditStrip
              className="mt-10"
              eyebrow="Бесплатный SEO-аудит через личный кабинет"
              title={`Проверьте сайт ${e.name} или своего проекта в ЛК`}
              text="Личный кабинет за минуту проверит индексацию, скорость, мета-теги, разметку Event и Schema.org, а также видимость бренда в ответах ChatGPT и Алисы AI."
              placeholder={host || "nikalimp.ru"}
              buttonLabel="Проверить в ЛК"
            />
          </div>

          {related.length > 0 && (
            <div className="mx-auto mt-14 max-w-3xl">
              <h2 className="text-xl font-semibold tracking-tight">
                Похожие мероприятия и хакатоны
              </h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {related.map((item) => (
                  <li key={item.slug}>
                    <Link
                      href={`/events/${item.slug}/`}
                      className="group flex h-full flex-col rounded-xl border bg-card p-4 transition-colors hover:border-brand/40"
                    >
                      <span className="text-xs text-muted-foreground">
                        {item.datesLabel} · {item.city}
                      </span>
                      <span className="mt-1.5 font-semibold leading-snug group-hover:text-brand">
                        {item.name}
                      </span>
                      <span className="mt-1.5 flex-1 text-xs text-muted-foreground">
                        {item.short}
                      </span>
                      <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-brand">
                        Открыть карточку
                        <ArrowRight
                          className="size-3 transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="mt-6 text-center text-sm">
                <Link
                  href="/events/"
                  className="text-brand hover:underline"
                >
                  Весь календарь IT- и маркетинг-мероприятий →
                </Link>
              </p>
            </div>
          )}
        </Container>
      </Section>
      <Cta
        offer="seo"
        defaultTask={`SEO- и GEO-продвижение (конференция или участник «${e.name}»)`}
      />
    </>
  );
}
