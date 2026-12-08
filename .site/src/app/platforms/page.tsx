import type { Metadata } from "next";
import { getPlatforms, PLATFORM_CATEGORIES, PLATFORM_FORMATS, PLATFORM_REGIONS } from "@/lib/platforms";
import { site } from "@/lib/site";
import { metaDesc, metaTitle } from "@/lib/utils";
import { Container, Section } from "@/components/container";
import { Cta } from "@/components/cta";
import { InlineAuditStrip } from "@/components/inline-audit-strip";
import { JsonLd } from "@/components/json-ld";
import { PlatformsCatalog } from "@/components/platforms-catalog";
import { faqSchema, graph } from "@/lib/schema";

export const metadata: Metadata = {
  title: metaTitle("Внешние площадки и соцсети для SEO и GEO: каталог"),
  description: metaDesc("База из 26 внешних площадок и соцсетей для дистрибуции контента: Дзен, Хабр, VC.ru, Zenodo, Wikipedia, Telegram, YouTube, Reddit — теги форматов и стран."),
  alternates: { canonical: "/platforms/" },
};

const faq = [
  {
    q: "Зачем публиковать статьи на внешних площадках, если есть блог на сайте?",
    a: "Внешние площадки ускоряют индексацию тем, приносят упоминания бренда и формируют внешние сигналы для нейросетей. ChatGPT, Perplexity и Алиса AI часто берут факты из Хабра, VC.ru, Дзена, Wikipedia, Reddit и Zenodo.",
  },
  {
    q: "Не навредит ли кросспостинг SEO основного сайта?",
    a: "Чтобы избежать дублей, сначала публикуйте материал на своём сайте и дождитесь индексации (2⁠–⁠3 дня). Затем размещайте на внешней площадке адаптированную версию с указанием первоисточника или canonical-ссылкой, где площадка её поддерживает.",
  },
  {
    q: "Какие площадки лучше всего работают для цитирования в нейросетях (GEO)?",
    a: "Для русскоязычных ответов Алисы AI — Дзен, Хабр, VC.ru, Telegram и Пикабу. Для ChatGPT, Perplexity и Gemini — Wikipedia, Reddit, Zenodo, YouTube, Medium, Dev.to и LinkedIn.",
  },
  {
    q: "Как автоматизировать постинг в каналы и соцсети?",
    a: "Для Telegram, VK, X, Threads и MAX работают прямые API и боты (в том числе через личный кабинет NikAlimp). Для редакционных площадок вроде Хабра и VC.ru лучше готовить адаптированные версии с проверкой перед выходом.",
  },
];

export default function PlatformsPage() {
  const items = getPlatforms();
  const cards = items.map((p) => ({
    slug: p.slug,
    name: p.name,
    title: p.title,
    short: p.short,
    category: p.category,
    formats: p.formats,
    regions: p.regions,
    seoValue: p.seoValue,
    geoValue: p.geoValue,
    autopost: p.autopost,
  }));

  return (
    <>
      <JsonLd
        data={graph(
          {
            "@type": "CollectionPage",
            name: "Внешние площадки и соцсети для SEO и GEO",
            description: metadata.description,
            url: `${site.url}/platforms/`,
            inLanguage: "ru-RU",
          },
          {
            "@type": "ItemList",
            name: "Каталог площадок для дистрибуции контента",
            url: `${site.url}/platforms/`,
            numberOfItems: items.length,
            itemListElement: items.map((p, i) => ({
              "@type": "ListItem",
              position: i + 1,
              name: p.title,
              url: `${site.url}/platforms/${p.slug}/`,
            })),
          },
          faqSchema(faq),
        )}
      />
      <Section className="pt-12">
        <Container>
          <h1 className="mx-auto max-w-3xl text-balance text-center text-3xl font-semibold tracking-tight sm:text-4xl">
            Внешние площадки и соцсети для SEO и GEO
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-center text-lg text-muted-foreground">
            {items.length} площадок для дистрибуции статей, постов, видео и исследований. Выбирайте источники по формату контента и стране, чтобы усиливать индексацию сайта и попадать в ответы нейросетей.
          </p>

          <PlatformsCatalog
            items={cards}
            categories={PLATFORM_CATEGORIES}
            formats={PLATFORM_FORMATS}
            regions={PLATFORM_REGIONS}
          />

          <div className="mx-auto mt-14 max-w-3xl">
            <InlineAuditStrip
              eyebrow="Бесплатный SEO-аудит через личный кабинет"
              title="Проверьте свой сайт перед запуском дистрибуции"
              text="Личный кабинет за минуту проверит индексацию, скорость, заголовки, Schema.org и готовность к ответам ChatGPT и Алисы AI, чтобы трафик с внешних площадок конвертировался в заявки."
              buttonLabel="Проверить в ЛК"
            />
          </div>

          <div className="mx-auto mt-16 max-w-3xl space-y-6">
            <h2 className="text-2xl font-semibold tracking-tight">Как собрать связку площадок под свой рынок</h2>
            <div className="prose-site">
              <p>
                Одна статья на сайте редко приносит максимум охвата сама по себе. Когда вы переупаковываете материал под 3⁠–⁠4 профильные площадки, бренд одновременно появляется в поиске Яндекса, Google и ответах ИИ.
              </p>
              <ul>
                <li>
                  <strong>Для рынка России и СНГ:</strong> связка «Блог сайта + Telegram + Дзен + VC.ru или Хабр + VK / MAX». Она закрывает поиск Яндекса, Алису AI и тёплую подписку в мессенджере.
                </li>
                <li>
                  <strong>Для международного B2B и IT:</strong> связка «Блог сайта + LinkedIn + X + Reddit + Dev.to / Medium + Zenodo». Эти домены чаще всего цитируют Perplexity, ChatGPT и Google AI Overviews.
                </li>
                <li>
                  <strong>Для видео-охватов:</strong> один короткий ролик переупаковывается в YouTube Shorts, VK Видео, Rutube и Reels без повторной съёмки.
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
      <Cta offer="content" />
    </>
  );
}
