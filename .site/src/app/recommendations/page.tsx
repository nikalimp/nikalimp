import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Clock, Lightbulb } from "lucide-react";
import { getRecommendations, RECOMMENDATION_CATEGORIES } from "@/lib/recommendations";
import { site } from "@/lib/site";
import { metaDesc, metaTitle } from "@/lib/utils";
import { Container, Section } from "@/components/container";
import { Cta } from "@/components/cta";
import { JsonLd } from "@/components/json-ld";
import { faqSchema, graph } from "@/lib/schema";

const catId = (i: number) => `cat-${i + 1}`;

export const metadata: Metadata = {
  title: metaTitle("Рекомендации: лайфхаки и инструкции по SEO, GEO и сайтам"),
  description: metaDesc("Практические лайфхаки и пошаговые инструкции по SEO, GEO и ускорению сайтов: как найти идеи новых страниц, проверить бренд в ИИ, собрать llms.txt и FAQ."),
  alternates: { canonical: "/recommendations/" },
};

const faq = [
  { q: "Чем «Рекомендации» отличаются от статей в блоге?", a: "В блоге мы разбираем исследования, кейсы и стратегию. В «Рекомендациях» лежат короткие пошаговые лайфхаки на 5⁠–⁠15 минут: открыли инструкцию, повторили шаги, скопировали промпт и сразу получили результат на своём сайте." },
  { q: "Нужны ли платные программы для этих инструкций?", a: "Нет. Все руководства построены на бесплатных сервисах: Google Search Console, Яндекс Вебмастер, PageSpeed Insights, браузер и любая доступная нейросеть." },
  { q: "Подходят ли инструкции для сайтов в России?", a: "Да. Там, где западные гайды опираются только на Google Search Console и ChatGPT, мы добавляем шаги для Яндекс Вебмастера и Алисы AI." },
  { q: "Можно предложить свой лайфхак в коллекцию?", a: "Да, напишите в Telegram и пришлите идею или разбор. Проверенные сценарии мы оформляем в инструкцию и добавляем сюда с указанием источника." },
];

export default function RecommendationsPage() {
  const items = getRecommendations();
  const grouped = RECOMMENDATION_CATEGORIES.map((name, i) => ({
    id: catId(i),
    name,
    items: items.filter((r) => r.category === name),
  })).filter((g) => g.items.length > 0);

  return (
    <>
      <JsonLd
        data={graph(
          {
            "@type": "ItemList",
            name: "Рекомендации NikAlimp: лайфхаки и инструкции",
            url: `${site.url}/recommendations/`,
            numberOfItems: items.length,
            itemListElement: items.map((r, i) => ({
              "@type": "ListItem",
              position: i + 1,
              name: r.title,
              url: `${site.url}/recommendations/${r.slug}/`,
            })),
          },
          faqSchema(faq),
        )}
      />
      <Section className="pt-12">
        <Container>
          <h1 className="mx-auto max-w-3xl text-balance text-center text-3xl font-semibold tracking-tight sm:text-4xl">Рекомендации</h1>
          <p className="mx-auto mt-4 max-w-2xl text-center text-lg text-muted-foreground">
            {items.length} практических лайфхаков с пошаговыми инструкциями и готовыми промптами. Берите любой сценарий на 5⁠–⁠15 минут, чтобы находить идеи страниц, расти в поиске и нейросетях и ускорять сайт без сложной разработки.
          </p>

          <nav aria-label="Категории рекомендаций" className="mt-8 flex flex-wrap justify-center gap-2">
            {grouped.map((g) => (
              <a key={g.id} href={`#${g.id}`} className="rounded-full border bg-card px-4 py-1.5 text-sm font-medium transition-colors hover:border-brand/50 hover:text-brand">
                {g.name} <span className="ml-1 font-mono text-xs text-muted-foreground">{g.items.length}</span>
              </a>
            ))}
          </nav>

          <div className="mt-12 space-y-14">
            {grouped.map((g) => (
              <section key={g.id} id={g.id} className="scroll-mt-20">
                <div className="flex items-baseline justify-between border-b pb-3">
                  <h2 className="text-2xl font-semibold tracking-tight">{g.name}</h2>
                  <span className="font-mono text-xs text-muted-foreground">{g.items.length}</span>
                </div>
                <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {g.items.map((r) => (
                    <li key={r.slug}>
                      <Link href={`/recommendations/${r.slug}/`} className="card group flex h-full flex-col rounded-xl border bg-card p-5 transition-colors hover:border-brand/40">
                        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1.5 font-medium text-brand">
                            <Lightbulb className="size-3.5 shrink-0" />
                            {r.level}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full border bg-background px-2.5 py-0.5 font-mono text-[11px]">
                            <Clock className="size-3" />
                            {r.time}
                          </span>
                        </div>
                        <p className="mt-3 font-semibold leading-snug group-hover:text-brand">{r.title}</p>
                        <p className="mt-2 flex-1 text-sm text-muted-foreground">{r.short}</p>
                        {r.tools.length > 0 && (
                          <p className="mt-3 flex flex-wrap gap-1.5">
                            {r.tools.slice(0, 3).map((t) => (
                              <span key={t} className="rounded-full border bg-background px-2 py-0.5 text-[11px] text-muted-foreground">{t}</span>
                            ))}
                          </p>
                        )}
                        <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand">
                          Открыть инструкцию<ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          <div className="mx-auto mt-16 max-w-3xl">
            <h2 className="text-2xl font-semibold tracking-tight">Как пользоваться коллекцией</h2>
            <p className="mt-3 text-muted-foreground">
              Каждая рекомендация решает одну конкретную задачу за один присест: найти упущенные запросы, проверить видимость бренда в нейросетях, собрать `llms.txt` или исправить битые ссылки. Внутри нет воды — только порядок шагов, готовый промпт для нейросети и проверка результата.
            </p>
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
      <Cta offer="seo" />
    </>
  );
}
