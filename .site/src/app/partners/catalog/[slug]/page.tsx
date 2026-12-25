import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, Mail, Send } from "lucide-react";
import { getPartner, getPartners, partnerPath, siteHost, telegramHandle } from "@/lib/partner-catalog";
import { breadcrumbs, graph, orgId } from "@/lib/schema";
import { site } from "@/lib/site";
import { metaDesc, metaTitle } from "@/lib/utils";
import { Container, Eyebrow, Section } from "@/components/container";
import { JsonLd } from "@/components/json-ld";
import { Button } from "@/components/ui/button";

export function generateStaticParams() {
  const all = getPartners();
  return all.length ? all.map((p) => ({ slug: p.slug })) : [{ slug: "none" }];
}

const pageTitle = (name: string, role: string) => `${name} — ${role}: партнёр NikAlimp`;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = getPartner(slug);
  if (!p) return {};
  const description = p.description ?? `${p.name}: ${p.role}. Партнёр NikAlimp, которого подключаю на проектах по этому направлению. Ссылки партнёра.`;
  return {
    title: metaTitle(pageTitle(p.name, p.role)),
    description: metaDesc(description),
    alternates: { canonical: partnerPath(p.slug) },
    // Мало подтверждённых фактов: страница есть, но в индекс не просится.
    robots: p.indexable ? undefined : { index: false, follow: true },
    openGraph: { title: pageTitle(p.name, p.role), url: `${site.url}${partnerPath(p.slug)}` },
  };
}

function SourceLink({ url, label }: { url: string; label: string }) {
  const external = /^https?:/.test(url);
  return external ? (
    <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 hover:text-brand">
      {label}<ArrowUpRight className="size-3" aria-hidden="true" />
    </a>
  ) : (
    <Link href={url} className="hover:text-brand">{label}</Link>
  );
}

export default async function PartnerPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = getPartner(slug);
  if (!p) notFound();

  const url = partnerPath(p.slug);
  const sameCategory = getPartners().filter((x) => x.category === p.category && x.slug !== p.slug);
  const sameAs = [p.telegram, p.site].filter((x): x is string => !!x);
  const initials = p.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

  return (
    <>
      <JsonLd
        data={graph(
          {
            "@type": "ProfilePage",
            name: pageTitle(p.name, p.role),
            url: `${site.url}${url}`,
            inLanguage: "ru-RU",
            mainEntity: {
              "@type": "Person",
              name: p.name,
              jobTitle: p.role,
              url: `${site.url}${url}`,
              ...(p.photo ? { image: `${site.url}${p.photo}` } : {}),
              ...(sameAs.length ? { sameAs } : {}),
              ...(p.org && p.orgUrl ? { worksFor: { "@type": "Organization", name: p.org, url: p.orgUrl } } : {}),
            },
          },
          breadcrumbs([
            { name: "Главная", path: "/" },
            { name: "Партнёрская программа", path: "/partners/" },
            { name: "Каталог партнёров", path: "/partners/catalog/" },
            { name: p.name, path: url },
          ]),
        )}
      />
      <Section className="pt-12">
        <Container className="max-w-3xl">
          <nav aria-label="Хлебные крошки" className="mb-6 text-sm text-muted-foreground">
            <Link href="/partners/catalog/" className="hover:text-brand">← Каталог партнёров</Link>
          </nav>

          <div className="flex items-center gap-4">
            {p.photo ? (
              <img src={p.photo} alt={p.name} width={80} height={80} className="size-20 rounded-full border object-cover" />
            ) : (
              <span className="flex size-20 items-center justify-center rounded-full border bg-brand-bg font-mono text-lg font-semibold text-brand">{initials}</span>
            )}
            <div>
              <Eyebrow>{p.category}</Eyebrow>
              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{p.name}</h1>
              <p className="mt-1 text-lg text-muted-foreground">{p.role}</p>
            </div>
          </div>

          <h2 className="mt-10 text-2xl font-semibold tracking-tight">Чем полезен клиенту</h2>
          <p className="mt-3 text-muted-foreground">
            {p.benefit ?? `Подключаю партнёра на проектах по направлению «${p.role}». Подробное описание задач появится, когда будут подтверждены факты о его работе.`}
          </p>

          <h2 className="mt-10 text-2xl font-semibold tracking-tight">Что известно</h2>
          <p className="mt-3 text-sm text-muted-foreground">Направление «{p.role}» опубликовано на странице <Link href="/about/#partners" className="text-foreground underline underline-offset-4">«О нас»</Link>. Остальное взято из открытых источников. У каждого факта есть ссылка на источник: сайт партнёра, его публичный профиль в Telegram или страница «О нас». Опыт, клиентов и цены мы не добавляем без подтверждения.</p>
          {p.facts.length > 0 ? (
            <ul className="mt-4 divide-y rounded-xl border bg-card">
              {p.facts.map((f) => (
                <li key={f.text} className="p-4">
                  <p>{f.text}</p>
                  <p className="mt-1 text-xs text-muted-foreground">Источник: <SourceLink url={f.url} label={f.source} /></p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 rounded-xl border bg-card p-4 text-muted-foreground">Других подтверждённых фактов пока нет. Мы не добавляем опыт, клиентов и цены без источника.</p>
          )}

          <h2 className="mt-10 text-2xl font-semibold tracking-tight">Какие задачи закрывает</h2>
          <p className="mt-3 text-muted-foreground">
            Партнёр отвечает за направление «{p.role}». Когда в проекте студии нужен специалист этого профиля, я подключаю его на эту часть работы. Всё остальное остаётся у студии: сайт, структуру, тексты, SEO и видимость в нейросетях я веду сам. Так клиент получает одну команду и одного человека, который отвечает за результат.
          </p>

          <h2 className="mt-10 text-2xl font-semibold tracking-tight">Как подключается к проекту</h2>
          <p className="mt-3 text-muted-foreground">
            На сложных проектах я подключаю проверенных специалистов по направлениям: дизайн, разработка, маркетинг, AI-автоматизации, безопасность и QA. Партнёр работает на участке, где нужна его специализация. За каждую рекомендацию и участок работы отвечаю лично.
          </p>

          <h2 className="mt-10 text-2xl font-semibold tracking-tight">Как начать работу</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-muted-foreground">
            <li>Напишите мне в Telegram или на почту: что за проект и какая часть работы требует специалиста.</li>
            <li>Я решаю, что берёт студия, а что нужно отдать партнёру по направлению «{p.role}».</li>
            <li>При необходимости знакомлю вас с партнёром, и вы обсуждаете задачу напрямую.</li>
            <li>Я слежу за результатом и отвечаю за него перед вами.</li>
          </ol>


          {(p.telegram || p.site) && (
            <>
              <h2 className="mt-10 text-2xl font-semibold tracking-tight">Ссылки</h2>
              <div className="mt-4 flex flex-wrap gap-3">
                {p.telegram && <Button asChild variant="outline"><a href={p.telegram} target="_blank" rel="noopener noreferrer"><Send className="size-4" aria-hidden="true" />{telegramHandle(p.telegram)}</a></Button>}
                {p.site && <Button asChild variant="outline"><a href={p.site} target="_blank" rel="noopener noreferrer">{siteHost(p.site)}<ArrowUpRight className="size-4" aria-hidden="true" /></a></Button>}
              </div>
            </>
          )}

          {sameCategory.length > 0 && (
            <>
              <h2 className="mt-10 text-2xl font-semibold tracking-tight">Другие партнёры: {p.category.toLowerCase()}</h2>
              <ul className="mt-4 space-y-2">
                {sameCategory.map((x) => (
                  <li key={x.slug}><Link href={partnerPath(x.slug)} className="font-medium text-brand hover:underline">{x.name}</Link><span className="text-muted-foreground"> — {x.role}</span></li>
                ))}
              </ul>
            </>
          )}

          <div className="mt-12 rounded-xl border bg-card p-6">
            <h2 className="text-xl font-semibold tracking-tight">Нужен специалист на проект?</h2>
            <p className="mt-2 text-muted-foreground">Напишите мне: расскажите задачу, и я подскажу, кого из партнёров подключить. За каждую рекомендацию и участок работы отвечаю лично. Хотите сами попасть в каталог? Напишите в Telegram: расскажите о специализации и пришлите ссылки на сайт или портфолио.</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Button asChild><a href={site.telegram} target="_blank" rel="noopener"><Send className="size-4" aria-hidden="true" />Написать в Telegram</a></Button>
              <Button asChild variant="outline"><a href={`mailto:${site.email}`}><Mail className="size-4" aria-hidden="true" />Написать на почту</a></Button>
            </div>
          </div>
        </Container>
      </Section>
    </>
  );
}
