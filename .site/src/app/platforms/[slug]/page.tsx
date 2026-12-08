import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Bot, ExternalLink, Globe, Layers, Link2, Sparkles } from "lucide-react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { getPlatform, getPlatforms, platformHost } from "@/lib/platforms";
import { linkTerms } from "@/lib/glossary";
import { site } from "@/lib/site";
import { metaDesc, metaTitle } from "@/lib/utils";
import { Container, Section } from "@/components/container";
import { Cta } from "@/components/cta";
import { InlineAuditStrip } from "@/components/inline-audit-strip";
import { JsonLd } from "@/components/json-ld";
import { breadcrumbs, faqSchema, graph, orgId, personId } from "@/lib/schema";

export function generateStaticParams() {
  const all = getPlatforms();
  return all.length ? all.map((p) => ({ slug: p.slug })) : [{ slug: "none" }];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = getPlatform(slug);
  if (!p) return {};
  return {
    title: metaTitle(p.seoTitle ?? p.title),
    description: metaDesc(p.description),
    alternates: { canonical: `/platforms/${p.slug}/` },
    openGraph: {
      type: "article",
      title: p.title,
      description: metaDesc(p.description),
      publishedTime: p.date,
      modifiedTime: p.updated ?? p.date,
    },
  };
}

export default async function PlatformDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = getPlatform(slug);
  if (!p) notFound();

  const all = getPlatforms();
  const related = p.related
    .map((s) => all.find((x) => x.slug === s))
    .filter((x): x is NonNullable<typeof x> => !!x);
  const url = `/platforms/${p.slug}/`;
  const host = platformHost(p.website);

  return (
    <>
      <JsonLd
        data={graph(
          {
            "@type": "Article",
            headline: p.title,
            description: p.description,
            datePublished: p.date,
            dateModified: p.updated ?? p.date,
            inLanguage: "ru-RU",
            url: `${site.url}${url}`,
            mainEntityOfPage: `${site.url}${url}`,
            author: { "@id": personId },
            publisher: { "@id": orgId },
          },
          ...(p.faq.length ? [faqSchema(p.faq)] : []),
          breadcrumbs([
            { name: "Главная", path: "/" },
            { name: "Библиотеки", path: "/libraries/" },
            { name: "Внешние площадки", path: "/platforms/" },
            { name: p.name, path: url },
          ]),
        )}
      />
      <Section className="pt-12">
        <Container className="max-w-4xl">
          <nav aria-label="Хлебные крошки" className="mb-6 text-center text-sm text-muted-foreground">
            <Link href="/" className="hover:text-foreground">Главная</Link> /{" "}
            <Link href="/libraries/" className="hover:text-foreground">Библиотеки</Link> /{" "}
            <Link href="/platforms/" className="hover:text-foreground">Внешние площадки</Link>
          </nav>

          <p className="text-center font-mono text-xs uppercase tracking-wider text-brand">
            {p.category}
          </p>
          <h1 className="mx-auto mt-2 max-w-3xl text-balance text-center text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
            {p.title}
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-center text-base text-muted-foreground">
            {p.short}
          </p>

          <div className="mx-auto mt-8 grid max-w-3xl gap-4 rounded-xl border bg-card p-5 sm:grid-cols-2">
            <div>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Globe className="size-3.5 text-brand" aria-hidden="true" />Доступность и страны
              </p>
              <p className="mt-1 text-sm font-medium">{p.regions.join(" · ")}</p>
            </div>
            <div>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Sparkles className="size-3.5 text-brand" aria-hidden="true" />Ценность для SEO и GEO
              </p>
              <p className="mt-1 text-sm font-medium">{p.seoValue} · {p.geoValue}</p>
            </div>
            <div>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Link2 className="size-3.5 text-brand" aria-hidden="true" />Ссылки и трафик
              </p>
              <p className="mt-1 text-sm font-medium">{p.linkType}</p>
            </div>
            <div>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Bot className="size-3.5 text-brand" aria-hidden="true" />Автопостинг и API
              </p>
              <p className="mt-1 text-sm font-medium">{p.autopost}</p>
            </div>
            {p.formats.length > 0 && (
              <div className="sm:col-span-2">
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Layers className="size-3.5 text-brand" aria-hidden="true" />Поддерживаемые форматы
                </p>
                <p className="mt-2 flex flex-wrap gap-1.5">
                  {p.formats.map((f) => (
                    <span key={f} className="rounded-full border bg-background px-2.5 py-0.5 text-xs">
                      {f}
                    </span>
                  ))}
                </p>
              </div>
            )}
            {p.website && (
              <div className="border-t pt-3 sm:col-span-2">
                <a
                  href={p.website}
                  target="_blank"
                  rel="noopener nofollow"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline"
                >
                  Открыть площадку: {host}
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              </div>
            )}
          </div>

          <article className="prose-site mx-auto mt-10 max-w-3xl">
            <Markdown remarkPlugins={[remarkGfm]}>{linkTerms(p.body)}</Markdown>
          </article>

          <div className="mx-auto max-w-3xl">
            <InlineAuditStrip
              className="mt-10"
              eyebrow="Бесплатный SEO-аудит через личный кабинет"
              title={`Подготовьте сайт к трафику с ${p.name}`}
              text="Перед запуском публикаций проверьте индексацию, скорость, разметку Schema.org и видимость в нейросетях — личный кабинет покажет отчёт за минуту."
              buttonLabel="Проверить в ЛК"
            />
          </div>

          {related.length > 0 && (
            <div className="mx-auto mt-14 max-w-3xl">
              <h2 className="text-xl font-semibold tracking-tight">Смежные площадки</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {related.map((item) => (
                  <li key={item.slug}>
                    <Link
                      href={`/platforms/${item.slug}/`}
                      className="group flex h-full flex-col rounded-xl border bg-card p-4 transition-colors hover:border-brand/40"
                    >
                      <span className="text-xs text-muted-foreground">{item.regions.slice(0, 2).join(" · ")}</span>
                      <span className="mt-1.5 font-semibold leading-snug group-hover:text-brand">{item.name}</span>
                      <span className="mt-1.5 flex-1 text-xs text-muted-foreground">{item.short}</span>
                      <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-brand">
                        Открыть разбор
                        <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="mt-6 text-center text-sm">
                <Link href="/platforms/" className="text-brand hover:underline">Все внешние площадки для SEO и GEO →</Link>
              </p>
            </div>
          )}
        </Container>
      </Section>
      <Cta offer="content" defaultTask={`Настройка дистрибуции контента и автопостинга в ${p.name}`} />
    </>
  );
}
