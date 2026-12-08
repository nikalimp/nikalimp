import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Banknote, Building2, Calendar, ExternalLink, MapPin, Users } from "lucide-react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { clubHost, getBusinessClub, getBusinessClubs } from "@/lib/business-clubs";
import { linkTerms } from "@/lib/glossary";
import { site } from "@/lib/site";
import { metaDesc, metaTitle } from "@/lib/utils";
import { Container, Section } from "@/components/container";
import { Cta } from "@/components/cta";
import { InlineAuditStrip } from "@/components/inline-audit-strip";
import { JsonLd } from "@/components/json-ld";
import { breadcrumbs, faqSchema, graph, orgId, personId } from "@/lib/schema";

export function generateStaticParams() {
  const all = getBusinessClubs();
  return all.length ? all.map((c) => ({ slug: c.slug })) : [{ slug: "none" }];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const c = getBusinessClub(slug);
  if (!c) return {};
  return {
    title: metaTitle(c.seoTitle ?? c.title),
    description: metaDesc(c.description),
    alternates: { canonical: `/business-clubs/${c.slug}/` },
    openGraph: {
      type: "article",
      title: c.title,
      description: metaDesc(c.description),
      publishedTime: c.date,
      modifiedTime: c.updated ?? c.date,
    },
  };
}

export default async function BusinessClubDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = getBusinessClub(slug);
  if (!c) notFound();

  const all = getBusinessClubs();
  const related = c.related
    .map((s) => all.find((x) => x.slug === s))
    .filter((x): x is NonNullable<typeof x> => !!x);
  const url = `/business-clubs/${c.slug}/`;
  const host = clubHost(c.website);

  return (
    <>
      <JsonLd
        data={graph(
          {
            "@type": "Article",
            headline: c.title,
            description: c.description,
            datePublished: c.date,
            dateModified: c.updated ?? c.date,
            inLanguage: "ru-RU",
            url: `${site.url}${url}`,
            mainEntityOfPage: `${site.url}${url}`,
            author: { "@id": personId },
            publisher: { "@id": orgId },
            about: {
              "@type": "Organization",
              name: c.name,
              ...(c.website ? { url: c.website } : {}),
              ...(c.founded ? { foundingDate: c.founded } : {}),
            },
          },
          ...(c.faq.length ? [faqSchema(c.faq)] : []),
          breadcrumbs([
            { name: "Главная", path: "/" },
            { name: "Библиотеки", path: "/libraries/" },
            { name: "Бизнес-клубы", path: "/business-clubs/" },
            { name: c.name, path: url },
          ]),
        )}
      />
      <Section className="pt-12">
        <Container className="max-w-4xl">
          <nav aria-label="Хлебные крошки" className="mb-6 text-center text-sm text-muted-foreground">
            <Link href="/" className="hover:text-foreground">Главная</Link> /{" "}
            <Link href="/libraries/" className="hover:text-foreground">Библиотеки</Link> /{" "}
            <Link href="/business-clubs/" className="hover:text-foreground">Бизнес-клубы</Link>
          </nav>

          <p className="text-center font-mono text-xs uppercase tracking-wider text-brand">
            {c.country} · {c.segment}
          </p>
          <h1 className="mx-auto mt-2 max-w-3xl text-balance text-center text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
            {c.title}
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-center text-base text-muted-foreground">
            {c.short}
          </p>

          <div className="mx-auto mt-8 grid max-w-3xl gap-4 rounded-xl border bg-card p-5 sm:grid-cols-2">
            <div>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <MapPin className="size-3.5 text-brand" aria-hidden="true" />География
              </p>
              <p className="mt-1 text-sm font-medium">{c.country}: {c.cities.join(", ")}</p>
            </div>
            <div>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Users className="size-3.5 text-brand" aria-hidden="true" />Порог входа
              </p>
              <p className="mt-1 text-sm font-medium">{c.threshold}</p>
            </div>
            <div>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Banknote className="size-3.5 text-brand" aria-hidden="true" />Стоимость участия
              </p>
              <p className="mt-1 text-sm font-medium">{c.price}</p>
            </div>
            <div>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Calendar className="size-3.5 text-brand" aria-hidden="true" />Основание
              </p>
              <p className="mt-1 text-sm font-medium">
                {c.founded ? `С ${c.founded} года` : "Действующее сообщество"}
                {c.founder ? ` · ${c.founder}` : ""}
              </p>
            </div>
            {c.audience && (
              <div className="sm:col-span-2">
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Building2 className="size-3.5 text-brand" aria-hidden="true" />Аудитория
                </p>
                <p className="mt-1 text-sm">{c.audience}</p>
              </div>
            )}
            {c.formats.length > 0 && (
              <div className="sm:col-span-2">
                <p className="text-xs text-muted-foreground">Форматы встреч</p>
                <p className="mt-2 flex flex-wrap gap-1.5">
                  {c.formats.map((f) => (
                    <span key={f} className="rounded-full border bg-background px-2.5 py-0.5 text-xs">
                      {f}
                    </span>
                  ))}
                </p>
              </div>
            )}
            {c.website && (
              <div className="border-t pt-3 sm:col-span-2">
                <a
                  href={c.website}
                  target="_blank"
                  rel="noopener nofollow"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline"
                >
                  Официальный сайт: {host}
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              </div>
            )}
          </div>

          <article className="prose-site mx-auto mt-10 max-w-3xl">
            <Markdown remarkPlugins={[remarkGfm]}>{linkTerms(c.body)}</Markdown>
          </article>

          <div className="mx-auto max-w-3xl">
            <InlineAuditStrip
              className="mt-10"
              eyebrow="Бесплатный SEO-аудит через личный кабинет"
              title={`Проверьте сайт ${c.name} или своего бизнеса в ЛК`}
              text="Личный кабинет за минуту проверит индексацию, скорость, мета-теги, разметку Schema.org и доступ для ChatGPT и Алисы AI, а затем соберёт список приоритетных правок."
              placeholder={host || "nikalimp.ru"}
              buttonLabel="Проверить в ЛК"
            />
          </div>

          {related.length > 0 && (
            <div className="mx-auto mt-14 max-w-3xl">
              <h2 className="text-xl font-semibold tracking-tight">Похожие бизнес-клубы</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {related.map((item) => (
                  <li key={item.slug}>
                    <Link
                      href={`/business-clubs/${item.slug}/`}
                      className="group flex h-full flex-col rounded-xl border bg-card p-4 transition-colors hover:border-brand/40"
                    >
                      <span className="text-xs text-muted-foreground">
                        {item.country} · {item.cities.slice(0, 2).join(", ")}
                      </span>
                      <span className="mt-1.5 font-semibold leading-snug group-hover:text-brand">{item.title}</span>
                      <span className="mt-1.5 flex-1 text-xs text-muted-foreground">{item.short}</span>
                      <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-brand">
                        Открыть обзор
                        <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="mt-6 text-center text-sm">
                <Link href="/business-clubs/" className="text-brand hover:underline">Все бизнес-клубы России и СНГ →</Link>
              </p>
            </div>
          )}
        </Container>
      </Section>
      <Cta offer="seo" defaultTask={`SEO- и GEO-аудит сайта (участник или команда «${c.name}»)`} />
    </>
  );
}
