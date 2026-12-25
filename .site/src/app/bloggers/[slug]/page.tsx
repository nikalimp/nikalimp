import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ExternalLink } from "lucide-react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { getBlogger, getBloggers, isBloggerIndexed, similarBloggers } from "@/lib/bloggers";
import { site } from "@/lib/site";
import { metaDesc, metaTitle } from "@/lib/utils";
import { Container, Section } from "@/components/container";
import { Cta } from "@/components/cta";
import { JsonLd } from "@/components/json-ld";
import { breadcrumbs, graph } from "@/lib/schema";

export function generateStaticParams() {
  const all = getBloggers();
  return all.length ? all.map((b) => ({ slug: b.slug })) : [{ slug: "none" }];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const b = getBlogger(slug);
  if (!b) return {};
  return {
    title: metaTitle(b.title),
    description: metaDesc(b.description),
    alternates: { canonical: `/bloggers/${b.slug}/` },
    // Мало собственного текста — страница не попадает в поиск (стандарт §2 «Индексация»)
    ...(!isBloggerIndexed(b) ? { robots: { index: false, follow: true } } : {}),
  };
}

const ru = (d: string) => d.split("-").reverse().join(".");

export default async function BloggerPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const b = getBlogger(slug);
  if (!b) notFound();
  const url = `/bloggers/${b.slug}/`;
  const similar = similarBloggers(b);
  const mail = `mailto:${site.email}?subject=${encodeURIComponent(`Карточка «${b.name}»: исправить или удалить`)}`;

  return (
    <>
      <JsonLd
        data={graph(
          {
            "@type": "WebPage",
            name: b.title,
            description: b.description,
            url: `${site.url}${url}`,
            inLanguage: "ru-RU",
            dateModified: b.updated ?? b.date,
            about: { "@type": "Thing", name: b.name, url: b.platforms[0].url },
          },
          breadcrumbs([
            { name: "Главная", path: "/" },
            { name: "Библиотеки", path: "/libraries/" },
            { name: "Блогеры и каналы", path: "/bloggers/" },
            { name: b.name, path: url },
          ]),
        )}
      />
      <Section className="pt-12">
        <Container>
          <nav aria-label="Хлебные крошки" className="mb-6 text-center text-sm text-muted-foreground">
            <Link href="/" className="hover:text-foreground">Главная</Link> /{" "}
            <Link href="/libraries/" className="hover:text-foreground">Библиотеки</Link> /{" "}
            <Link href="/bloggers/" className="hover:text-foreground">Блогеры и каналы</Link>
          </nav>
          <p className="text-center font-mono text-xs uppercase tracking-wider text-brand">{b.topics.join(" · ")}</p>
          <h1 className="mx-auto mt-2 max-w-3xl text-balance text-center text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{b.title}</h1>
          <p className="mx-auto mt-3 max-w-2xl text-center text-base text-muted-foreground">{b.short}</p>

          <div className="mx-auto mt-8 max-w-3xl rounded-xl border bg-card p-5">
            <dl className="grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-foreground">Язык</dt>
                <dd className="mt-1 text-sm font-medium">{b.language}</dd>
              </div>
              {b.author && (
                <div>
                  <dt className="text-xs text-muted-foreground">Автор (по описанию канала)</dt>
                  <dd className="mt-1 text-sm font-medium">{b.author}</dd>
                </div>
              )}
            </dl>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr><th className="py-2 pr-4 font-normal">Площадка</th><th className="py-2 pr-4 font-normal">Аудитория</th><th className="py-2 pr-4 font-normal">Проверено</th><th className="py-2 font-normal">Источник цифры</th></tr>
                </thead>
                <tbody>
                  {b.platforms.map((p) => (
                    <tr key={p.url} className="border-t">
                      <td className="py-2 pr-4"><a href={p.url} target="_blank" rel="noopener nofollow" className="inline-flex items-center gap-1 font-medium text-brand hover:underline">{p.name}<ExternalLink className="size-3.5" aria-hidden="true" /></a></td>
                      <td className="py-2 pr-4">{p.audience}</td>
                      <td className="py-2 pr-4">{ru(p.checked)}</td>
                      <td className="py-2">{p.source ? <a href={p.source} target="_blank" rel="noopener nofollow" className="text-brand hover:underline">страница канала</a> : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <article className="prose-site mx-auto mt-10 max-w-3xl">
            <Markdown remarkPlugins={[remarkGfm]}>{b.body}</Markdown>
          </article>

          <div className="mx-auto mt-10 max-w-3xl rounded-xl border bg-card p-5">
            <h2 className="text-lg font-semibold tracking-tight">Исправить или удалить карточку</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Данные взяты из открытых источников на {ru(b.platforms[0].checked)}. Если вы автор канала и хотите что-то исправить или убрать карточку, напишите нам.
            </p>
            <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm font-medium">
              <a href={mail} className="text-brand hover:underline">{site.email}</a>
              <a href={site.telegram} target="_blank" rel="noopener" className="text-brand hover:underline">Telegram @nikitaaalimpiev</a>
            </p>
          </div>

          {similar.length > 0 && (
            <div className="mx-auto mt-14 max-w-3xl">
              <h2 className="text-xl font-semibold tracking-tight">Похожие каналы</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {similar.map((s) => (
                  <li key={s.slug}>
                    <Link href={`/bloggers/${s.slug}/`} className="group flex h-full flex-col rounded-xl border bg-card p-4 transition-colors hover:border-brand/40">
                      <span className="text-xs text-muted-foreground">{s.platforms[0].name} · {s.platforms[0].audience}</span>
                      <span className="mt-1.5 font-semibold leading-snug group-hover:text-brand">{s.name}</span>
                      <span className="mt-1.5 flex-1 text-xs text-muted-foreground">{s.short}</span>
                      <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-brand">Открыть<ArrowRight className="size-3" aria-hidden="true" /></span>
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="mt-6 text-center text-sm"><Link href="/bloggers/" className="text-brand hover:underline">Все блогеры и каналы →</Link></p>
            </div>
          )}
        </Container>
      </Section>
      <Cta offer="seo" />
    </>
  );
}
