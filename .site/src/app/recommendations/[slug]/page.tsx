import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Clock, Lightbulb, Wrench } from "lucide-react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { getRecommendation, getRecommendations } from "@/lib/recommendations";
import { formatDate } from "@/lib/posts";
import { linkTerms } from "@/lib/glossary";
import { site } from "@/lib/site";
import { metaDesc, metaTitle } from "@/lib/utils";
import { Container, Section } from "@/components/container";
import { Cta } from "@/components/cta";
import { InlineAuditStrip } from "@/components/inline-audit-strip";
import { JsonLd } from "@/components/json-ld";
import { breadcrumbs, faqSchema, graph, orgId, personId } from "@/lib/schema";

export function generateStaticParams() {
  const all = getRecommendations();
  return all.length ? all.map((r) => ({ slug: r.slug })) : [{ slug: "none" }];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const r = getRecommendation(slug);
  if (!r) return {};
  return {
    title: metaTitle(r.seoTitle ?? r.title),
    description: metaDesc(r.description),
    alternates: { canonical: `/recommendations/${r.slug}/` },
    openGraph: {
      type: "article",
      title: r.title,
      description: metaDesc(r.description),
      publishedTime: r.date,
      modifiedTime: r.updated ?? r.date,
    },
  };
}

export default async function RecommendationDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const r = getRecommendation(slug);
  if (!r) notFound();

  const all = getRecommendations();
  const related = r.related
    .map((s) => all.find((x) => x.slug === s))
    .filter((x): x is NonNullable<typeof x> => !!x);
  const url = `/recommendations/${r.slug}/`;

  return (
    <>
      <JsonLd
        data={graph(
          {
            "@type": "Article",
            headline: r.title,
            description: r.description,
            datePublished: r.date,
            dateModified: r.updated ?? r.date,
            inLanguage: "ru-RU",
            url: `${site.url}${url}`,
            mainEntityOfPage: `${site.url}${url}`,
            author: { "@id": personId },
            publisher: { "@id": orgId },
          },
          ...(r.faq.length ? [faqSchema(r.faq)] : []),
          breadcrumbs([
            { name: "Главная", path: "/" },
            { name: "Продукты", path: "/products/" },
            { name: "Рекомендации", path: "/recommendations/" },
            { name: r.title, path: url },
          ]),
        )}
      />
      <Section className="pt-12">
        <Container className="max-w-4xl">
          <nav aria-label="Хлебные крошки" className="mb-6 text-center text-sm text-muted-foreground">
            <Link href="/" className="hover:text-foreground">Главная</Link> /{" "}
            <Link href="/products/" className="hover:text-foreground">Продукты</Link> /{" "}
            <Link href="/recommendations/" className="hover:text-foreground">Рекомендации</Link>
          </nav>

          <p className="text-center font-mono text-xs uppercase tracking-wider text-brand">
            {r.category} · {r.level}
          </p>
          <h1 className="mx-auto mt-2 max-w-3xl text-balance text-center text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
            {r.title}
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-center text-sm text-muted-foreground">
            <Link href="/cases/" className="hover:text-foreground">{site.person}</Link> · {formatDate(r.date)}
            {r.updated && r.updated !== r.date && <> · обновлено {formatDate(r.updated)}</>}
          </p>

          <div className="mx-auto mt-8 grid max-w-3xl gap-4 rounded-xl border bg-card p-5 sm:grid-cols-2">
            <div>
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Clock className="size-4 text-brand" />Время на выполнение
              </p>
              <p className="mt-1.5 font-semibold">{r.time}</p>
              {r.source && (
                <p className="mt-2 text-xs text-muted-foreground">Источник идеи: {r.source}</p>
              )}
            </div>
            {r.tools.length > 0 && (
              <div>
                <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Wrench className="size-4 text-brand" />Что понадобится
                </p>
                <p className="mt-2 flex flex-wrap gap-1.5">
                  {r.tools.map((tool) => (
                    <span key={tool} className="rounded-full border bg-background px-2.5 py-0.5 text-xs">{tool}</span>
                  ))}
                </p>
              </div>
            )}
          </div>

          <article className="prose-site mx-auto mt-10 max-w-3xl [&_pre]:whitespace-pre-wrap">
            <Markdown remarkPlugins={[remarkGfm]}>{linkTerms(r.body)}</Markdown>
          </article>

          <div className="mx-auto max-w-3xl">
            <InlineAuditStrip className="mt-10" />
          </div>

          {related.length > 0 && (
            <div className="mx-auto mt-14 max-w-3xl">
              <h2 className="text-xl font-semibold tracking-tight">Другие рекомендации</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-3">
                {related.map((item) => (
                  <li key={item.slug}>
                    <Link href={`/recommendations/${item.slug}/`} className="group flex h-full flex-col rounded-xl border bg-card p-4 transition-colors hover:border-brand/40">
                      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Lightbulb className="size-3.5 text-brand" />
                        {item.time}
                      </span>
                      <span className="mt-1.5 font-semibold leading-snug group-hover:text-brand">{item.title}</span>
                      <span className="mt-1.5 flex-1 text-xs text-muted-foreground">{item.short}</span>
                      <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-brand">
                        Открыть<ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="mt-6 text-center text-sm">
                <Link href="/recommendations/" className="text-brand hover:underline">Все рекомендации →</Link>
              </p>
            </div>
          )}
        </Container>
      </Section>
      <Cta offer={r.offer} defaultTask={`Помощь с внедрением: «${r.title}»`} />
    </>
  );
}
