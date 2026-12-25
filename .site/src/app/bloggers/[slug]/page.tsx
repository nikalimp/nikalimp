import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ExternalLink } from "lucide-react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { getBlogger, getBloggers, isBloggerIndexed, KIND_LABEL, similarBloggers } from "@/lib/bloggers";
import { site } from "@/lib/site";
import { metaDesc, metaTitle } from "@/lib/utils";
import { Container, Section } from "@/components/container";
import { Cta } from "@/components/cta";
import { JsonLd } from "@/components/json-ld";
import { breadcrumbs, faqSchema, graph } from "@/lib/schema";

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
    // Мало собственных фактов: страница не попадает в поиск (стандарт §2 «Индексация»)
    ...(!isBloggerIndexed(b) ? { robots: { index: false, follow: true } } : {}),
  };
}

const ru = (d: string) => d.split("-").reverse().join(".");
const ext = "inline-flex items-center gap-1 font-medium text-brand hover:underline";

export default async function BloggerPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const b = getBlogger(slug);
  if (!b) notFound();
  const url = `/bloggers/${b.slug}/`;
  const similar = similarBloggers(b);
  const mail = `mailto:${site.email}?subject=${encodeURIComponent(`Карточка «${b.name}»: исправить или удалить`)}`;
  const noLink = b.platforms.filter((p) => !p.url);
  const kindLabel = KIND_LABEL[b.kind];

  const rows: [string, React.ReactNode][] = [];
  if (b.city) rows.push(["Город", b.city]);
  rows.push(["Язык", b.language]);
  if (b.formats.length) rows.push(["Форматы", b.formats.join(", ")]);
  if (b.price) rows.push(["Цена по данным автора", b.price]);
  if (b.brands.length) rows.push(["Бренды по данным автора", b.brands.join(", ")]);
  if (b.stats)
    rows.push([
      "Просмотры постов",
      `медиана ${b.stats.median.toLocaleString("ru-RU")} по ${b.stats.n} последним постам (${ru(b.stats.from)}–${ru(b.stats.to)})`,
    ]);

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
          },
          ...(b.faq.length ? [faqSchema(b.faq)] : []),
          breadcrumbs([
            { name: "Главная", path: "/" },
            { name: "Библиотеки", path: "/libraries/" },
            { name: "UGC-авторы и каналы", path: "/bloggers/" },
            { name: b.name, path: url },
          ]),
        )}
      />
      <Section className="pt-12">
        <Container>
          <nav aria-label="Хлебные крошки" className="mb-6 text-center text-sm text-muted-foreground">
            <Link href="/" className="hover:text-foreground">Главная</Link> /{" "}
            <Link href="/libraries/" className="hover:text-foreground">Библиотеки</Link> /{" "}
            <Link href="/bloggers/" className="hover:text-foreground">UGC-авторы и каналы</Link>
          </nav>
          <p className="text-center font-mono text-xs uppercase tracking-wider text-brand">{kindLabel} · {b.topics.slice(0, 3).join(" · ")}</p>
          <h1 className="mx-auto mt-2 max-w-3xl text-balance text-center text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{b.title}</h1>
          <p className="mx-auto mt-3 max-w-2xl text-center text-base text-muted-foreground">{b.short}</p>

          <div className="mx-auto mt-8 max-w-3xl rounded-xl border bg-card p-5">
            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              {rows.map(([k, v]) => (
                <div key={k} className={String(v).length > 70 ? "sm:col-span-2" : ""}>
                  <dt className="text-xs text-muted-foreground">{k}</dt>
                  <dd className="mt-1 text-sm font-medium">{v}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr><th className="py-2 pr-4 font-normal">Площадка</th><th className="py-2 pr-4 font-normal">Аудитория по данным источника</th><th className="py-2 pr-4 font-normal">Проверено</th><th className="py-2 font-normal">Источник</th></tr>
                </thead>
                <tbody>
                  {b.platforms.map((p) => (
                    <tr key={p.name + p.url} className="border-t">
                      <td className="py-2 pr-4">
                        {p.url ? <a href={p.url} target="_blank" rel="noopener nofollow" className={ext}>{p.name}<ExternalLink className="size-3.5" aria-hidden="true" /></a> : <span className="font-medium">{p.name}</span>}
                      </td>
                      <td className="py-2 pr-4">{p.audience || "автор не публиковал"}</td>
                      <td className="py-2 pr-4">{p.checked ? ru(p.checked) : "—"}</td>
                      <td className="py-2">{p.source ? <a href={p.source} target="_blank" rel="noopener nofollow" className="text-brand hover:underline">страница-источник</a> : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {noLink.length > 0 && (
              <p className="mt-3 text-xs text-muted-foreground">
                {noLink.map((p) => p.name).join(", ")}: ссылку не ставим. Instagram принадлежит компании Meta, которую в России признали экстремистской и запретили. Имя аккаунта указано в тексте карточки.
              </p>
            )}

            {b.offer && (
              <p className="mt-4 border-t pt-4 text-sm">
                <span className="text-muted-foreground">Автор сам предлагает съёмку для брендов: </span>
                <a href={b.offer.url} target="_blank" rel="noopener nofollow" className={ext}>{b.offer.label}<ExternalLink className="size-3.5" aria-hidden="true" /></a>
                <span className="text-muted-foreground">, проверено {ru(b.offer.date)}</span>
              </p>
            )}
            {b.examples.length > 0 && (
              <div className="mt-4 border-t pt-4 text-sm">
                <p className="text-xs text-muted-foreground">Примеры работ и публикаций</p>
                <ul className="mt-2 space-y-1">
                  {b.examples.map((e) => (
                    <li key={e.url}>
                      <a href={e.url} target="_blank" rel="noopener nofollow" className={ext}>{e.label}<ExternalLink className="size-3.5" aria-hidden="true" /></a>
                      {e.date && <span className="text-muted-foreground"> · {ru(e.date)}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <article className="prose-site mx-auto mt-10 max-w-3xl">
            <Markdown remarkPlugins={[remarkGfm]}>{b.body}</Markdown>
          </article>

          <div className="mx-auto mt-10 max-w-3xl rounded-xl border bg-card p-5">
            <h2 className="text-lg font-semibold tracking-tight">Откуда данные и как исправить карточку</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Данные взяты из открытых источников на {ru(b.offer?.date ?? b.platforms[0].checked)}. Автор не сотрудничает с нашей студией, и мы не посредники в заказе. Если вы автор и хотите что-то исправить или убрать карточку, напишите нам. Ответим в течение трёх рабочих дней.
            </p>
            <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm font-medium">
              <a href={mail} className="text-brand hover:underline">{site.email}</a>
              <a href={site.telegram} target="_blank" rel="noopener" className="text-brand hover:underline">Telegram @nikitaaalimpiev</a>
            </p>
          </div>

          {similar.length > 0 && (
            <div className="mx-auto mt-14 max-w-3xl">
              <h2 className="text-xl font-semibold tracking-tight">{b.kind === "ugc" ? "Другие UGC-авторы" : "Другие каналы"}</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {similar.map((s) => (
                  <li key={s.slug}>
                    <Link href={`/bloggers/${s.slug}/`} className="group flex h-full flex-col rounded-xl border bg-card p-4 transition-colors hover:border-brand/40">
                      <span className="text-xs text-muted-foreground">{s.kind === "ugc" ? s.city || "UGC" : `${s.platforms[0].name} · ${s.platforms[0].audience}`}</span>
                      <span className="mt-1.5 font-semibold leading-snug group-hover:text-brand">{s.name}</span>
                      <span className="mt-1.5 flex-1 text-xs text-muted-foreground">{s.short}</span>
                      <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-brand">Открыть<ArrowRight className="size-3" aria-hidden="true" /></span>
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="mt-6 text-center text-sm"><Link href="/bloggers/" className="text-brand hover:underline">Весь справочник →</Link></p>
            </div>
          )}
        </Container>
      </Section>
      <Cta offer="seo" />
    </>
  );
}
