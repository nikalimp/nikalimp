import type { Metadata } from "next";
import Link from "next/link";
import { Mail, Send } from "lucide-react";
import { getCaseStudy } from "@/lib/case-studies";
import { PARTNER_CATEGORIES, getPartners, siteHost, telegramHandle } from "@/lib/partner-catalog";
import { breadcrumbs, graph, orgId } from "@/lib/schema";
import { site } from "@/lib/site";
import { metaDesc, metaTitle } from "@/lib/utils";
import { Container, Eyebrow, Section } from "@/components/container";
import { JsonLd } from "@/components/json-ld";
import { PartnerCatalog, type PartnerCardItem } from "@/components/partner-catalog";
import { Button } from "@/components/ui/button";

const path = "/partners/catalog/";
const title = "Каталог партнёров: дизайн, разработка, маркетинг";
const description = "Проверенные специалисты, с которыми NikAlimp подключает команду на сложных проектах: дизайн, разработка, маркетинг, AI-автоматизации, безопасность и QA.";

export const metadata: Metadata = {
  title: metaTitle(title),
  description: metaDesc(description),
  alternates: { canonical: path },
  openGraph: { title, url: `${site.url}${path}` },
};

export default function PartnerCatalogPage() {
  const partners = getPartners();
  const cards: PartnerCardItem[] = partners.map((p) => ({
    slug: p.slug,
    name: p.name,
    role: p.role,
    category: p.category,
    site: p.site,
    siteHost: p.site ? siteHost(p.site) : undefined,
    telegram: p.telegram,
    telegramHandle: p.telegram ? telegramHandle(p.telegram) : undefined,
    photo: p.photo,
    benefit: p.benefit,
    projects: p.projects.flatMap((s) => {
      const c = getCaseStudy(s);
      return c ? [{ slug: c.slug, title: c.title }] : [];
    }),
  }));

  return (
    <>
      <JsonLd
        data={graph(
          { "@type": "CollectionPage", name: title, description, url: `${site.url}${path}`, inLanguage: "ru-RU", about: { "@id": orgId } },
          {
            "@type": "ItemList",
            name: "Партнёры NikAlimp",
            url: `${site.url}${path}`,
            numberOfItems: partners.length,
            itemListElement: partners.map((p, i) => ({
              "@type": "ListItem",
              position: i + 1,
              item: {
                "@type": "Person",
                name: p.name,
                jobTitle: p.role,
                ...(p.site ? { url: p.site } : {}),
                ...(p.telegram || p.site ? { sameAs: [p.telegram, p.site].filter(Boolean) } : {}),
              },
            })),
          },
          breadcrumbs([
            { name: "Главная", path: "/" },
            { name: "Партнёрская программа", path: "/partners/" },
            { name: "Каталог партнёров", path },
          ]),
        )}
      />
      <Section className="pt-12">
        <Container>
          <h1 className="mx-auto max-w-3xl text-balance text-center text-3xl font-semibold tracking-tight sm:text-4xl">Каталог партнёров</h1>
          <p className="mx-auto mt-4 max-w-2xl text-center text-lg text-muted-foreground">
            {partners.length} специалистов, которых я подключаю на сложных проектах. За каждую рекомендацию и участок работы отвечаю лично. Выберите специализацию и напишите партнёру напрямую.
          </p>

          <PartnerCatalog items={cards} categories={PARTNER_CATEGORIES} />

          <div id="join" className="mx-auto mt-16 max-w-3xl scroll-mt-20 rounded-xl border bg-card p-6 sm:p-8">
            <Eyebrow>Стать партнёром</Eyebrow>
            <h2 className="text-2xl font-semibold tracking-tight">Хотите попасть в каталог?</h2>
            <p className="mt-3 text-muted-foreground">
              Напишите в Telegram или на почту: коротко о специализации, ссылка на сайт или портфолио и два-три проекта, которые можно показать. Я посмотрю работы, отвечу лично и добавлю карточку после согласования текста с вами.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild size="lg"><a href={site.telegram} target="_blank" rel="noopener"><Send className="size-4" aria-hidden="true" />Написать в Telegram</a></Button>
              <Button asChild size="lg" variant="outline"><a href={`mailto:${site.email}`}><Mail className="size-4" aria-hidden="true" />Написать на почту</a></Button>
            </div>
            <p className="mt-5 text-sm text-muted-foreground">
              Хотите рекомендовать клиентов за вознаграждение? Это отдельная <Link href="/partners/" className="text-foreground underline underline-offset-4">партнёрская программа</Link>.
            </p>
          </div>
        </Container>
      </Section>
    </>
  );
}
