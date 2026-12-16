import { Fragment } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Check,
  Factory,
  Globe,
  Layers,
  LayoutDashboard,
  MessageSquare,
  Palette,
  ShieldCheck,
} from "lucide-react";
import { getCaseStudies } from "@/lib/case-studies";
import { getDigests } from "@/lib/digests";
import { formatDate, getPosts } from "@/lib/posts";
import { cases, casesCount } from "@/lib/cases";
import { offers, support } from "@/lib/offers";
import { officeFloors } from "@/lib/office";
import { processFaq } from "@/lib/process";
import { faqSchema, graph, personId } from "@/lib/schema";
import { CaseStack } from "@/components/case-stack";
import { ProjectList } from "@/components/project-list";
import { ShowAll } from "@/components/show-all";
import { LogoMarquee } from "@/components/logo-marquee";
import { AccountPreview } from "@/components/account-preview";
import { HeroSiteForm } from "@/components/hero-site-form";
import { OfficeBuilding } from "@/components/office-building";
import { PositioningSection } from "@/components/positioning-section";
import { Container, Eyebrow, Section } from "@/components/container";
import { Button } from "@/components/ui/button";
import { JsonLd } from "@/components/json-ld";
import { Cta } from "@/components/cta";
import { FreshTabs } from "@/components/fresh-tabs";
import { SupportBillingToggle } from "@/components/support-billing-toggle";
import { site } from "@/lib/site";

const featureIcons = {
  design: Palette,
  geo: Globe,
  admin: LayoutDashboard,
  analytics: BarChart3,
  support: ShieldCheck,
  factory: Factory,
  collections: Layers,
  consultation: MessageSquare,
};

const faq = [
  { q: "Сколько стоит новый сайт?", a: `Новый AI-ready сайт под ключ стоит ${offers.website.price}: эксклюзивный дизайн, структура под спрос, разметка Schema.org, llms.txt и запуск на хостинге в РФ. Срок — 2⁠–⁠4 недели.` },
  { q: "Что входит в бандл за 250 000 ₽?", a: `В комплекс за ${offers.bundle.price} вместо ${offers.bundle.oldPrice} входят новый сайт (${offers.website.price}), администрирование на год (${support.shortPrice}), контент-завод (${offers.contentFactory.price}), коллекции (${offers.collections.price}) и стратегическая консультация (${offers.consultation.price}). Выгода — 100 000 ₽.` },
  { q: "Можно не показывать проект в портфолио?", a: "Можно. Мы собираем портфолио и делимся кейсами, чтобы показывать живые результаты, поэтому режим инкогнито стоит ×2 к цене проекта." },
  { q: "Что будет после запуска?", a: `Мы администрируем проекты: ежемесячные отчёты, новые инструменты и 2 итерации правок в год. Отдельно администрирование стоит ${support.monthlyPrice} по подписке или ${support.price} (${support.yearlySaving.toLowerCase()}), а в бандле за ${offers.bundle.price} первый год уже включён.` },
  { q: "Что такое GEO-продвижение?", a: "GEO (Generative Engine Optimization) — оптимизация сайта, контента и внешних упоминаний, чтобы нейросети вроде ChatGPT, Алисы AI, GigaChat и Perplexity упоминали и рекомендовали вас в своих ответах." },
  { q: "Какие нейросети важны в России?", a: "В первую очередь Алиса AI и нейропоиск Яндекса — они опираются на индекс Яндекса. Дальше GigaChat и DeepSeek, а для B2B и IT-аудитории — ChatGPT, Perplexity, Gemini и Claude." },
  { q: "Сколько ждать результат в нейросетях?", a: "Первые сигналы обычно появляются через 1⁠–⁠3 месяца, устойчивое присутствие в ответах — через 3⁠–⁠6 месяцев. Результат измеряем каждый месяц по пулу запросов." },
];

const homeFaq = [...faq, ...processFaq];

const eyebrowTips = [
  { label: "SEO", href: "/glossary/seo/", tip: "Search Engine Optimization: позиции сайта в выдаче Яндекса и Google" },
  { label: "GEO", href: "/glossary/geo/", tip: "Generative Engine Optimization: упоминания и рекомендации в ответах нейросетей" },
  { label: "AEO", href: "/glossary/aeo/", tip: "Answer Engine Optimization: попадание в быстрые ответы поиска и голосовых помощников" },
];

const GROWTH_TIMELINE = [
  { period: "1 месяц", title: "Фундамент и индексация", text: "Запуск AI-Ready сайта, подключение Вебмастера, Search Console, Метрики и первых страниц под спрос." },
  { period: "2⁠–⁠3 месяц", title: "Первые сигналы в ИИ", text: "Сайт индексируется, появляются первые упоминания по брендовым и узким коммерческим запросам." },
  { period: "4⁠–⁠6 месяц", title: "Рост доли и заявок", text: "Регулярный контент-завод и внешние упоминания выводят бизнес в ответы нейросетей и топ поиска." },
  { period: "6+ месяцев", title: "Накопительный эффект", text: "Каждая новая статья и кейс усиливают домен: стоимость заявки падает, а органика растёт без рекламы." },
];


const caseStudies = getCaseStudies();
const [latest, ...earlier] = cases;
const posts = getPosts().slice(0, 3);
const digests = getDigests().slice(0, 3);
const agentCount = officeFloors.reduce((count, floor) => count + floor.employees.length, 0);

export default function Home() {
  return (
    <>
      <JsonLd data={graph({
        "@type": "WebPage",
        "@id": `${site.url}/#homepage`,
        url: `${site.url}/`,
        name: site.title,
        author: { "@id": personId },
      }, faqSchema(homeFaq))} />

      {/* 1. Hero: SEO GEO AEO, центральное выравнивание, поле ввода сайта, визуализация ЛК и логотипы */}
      <Section className="hero pt-16 sm:pt-24">
        <div className="hero-bg" aria-hidden="true">
          <div className="hero-glow" />
        </div>
        <Container className="flex flex-col items-center text-center">
          <Eyebrow className="eyebrow-cycle hero-in">
            {eyebrowTips.map((t, i) => (
              <Fragment key={t.label}>
                {i > 0 && " · "}
                <span className="tip">
                  <span tabIndex={0} className="tip-trigger" aria-describedby={`tip-${i}`}>
                    {t.label}
                  </span>
                  <span role="tooltip" id={`tip-${i}`} className="tip-body">
                    {t.tip}
                    {t.href && (
                      <Link href={t.href} className="tip-more">
                        Подробнее →
                      </Link>
                    )}
                  </span>
                </span>
              </Fragment>
            ))}
          </Eyebrow>

          <h1 className="max-w-3xl text-[2.2rem] font-semibold leading-[1.08] tracking-tight text-balance sm:text-5xl lg:text-6xl">
            Продвижение бизнеса
            <br />
            в ответах нейросетей
          </h1>

          <p style={{ animationDelay: "260ms" }} className="hero-in mt-5 max-w-2xl text-base text-muted-foreground sm:text-lg">
            Проверьте свой сайт на качество SEO-оптимизации и получите список приоритетных правок бесплатно
          </p>

          <HeroSiteForm compact buttonLabel="Получить аудит" />
          <AccountPreview />
        </Container>

        <LogoMarquee />
      </Section>

      {/* 2. Интерактивное здание с архитектурой ИИ-агентов во всю ширину секции */}
      <section id="office" aria-label="Архитектура студии NikAlimp" className="px-sky relative scroll-mt-14 overflow-hidden border-y">
        <Container className="relative z-10 pt-14 text-center sm:pt-20">
          <div className="mx-auto max-w-2xl">
            <Eyebrow>Архитектура студии</Eyebrow>
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">ИИ-агенты команды NikAlimp</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              {agentCount} специализированных ИИ-агентов, которые ведут сайты от брифа и дизайн-системы до GEO-замеров, контент-завода и мониторинга 24/7. У каждого — своя зона ответственности и набор подключённых плагинов.
            </p>
          </div>
        </Container>
        <OfficeBuilding fullBleed compact />
      </section>

      {/* 3. Секция про сайты: выбор типа сайта + преимущества администрирования */}
      <Section id="sites" className="scroll-mt-14 border-t">
        <Container>
          <div className="mx-auto max-w-3xl text-center">
            <Eyebrow>Разработка</Eyebrow>
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              AI-native сайты для людей и нейросетей
            </h2>
            <p className="mt-4 text-muted-foreground">
              Каждый сайт собран так, чтобы его понимали и клиенты, и ChatGPT с Алисой AI. Выберите формат под вашу задачу.
            </p>
          </div>

          <div className="mt-10 grid gap-4 text-left md:grid-cols-2">
            <article className="card group relative flex h-full flex-col rounded-xl border bg-background p-6">
              <p className="text-lg font-semibold">
                <Link href={offers.website.href} className="after:absolute after:inset-0 after:rounded-xl">
                  {offers.website.title}
                </Link>{" "}
                <span className="text-muted-foreground">{offers.website.audience}</span>
              </p>
              <ul className="offer-tips relative z-10 mt-4 flex flex-1 flex-wrap content-start gap-2" aria-label="Что внутри">
                {offers.website.features.map((f, i) => {
                  const Icon = featureIcons[f.icon];
                  const id = `offer-${f.icon}-${i}`;
                  return (
                    <li key={f.label} className="tip">
                      <span
                        tabIndex={0}
                        aria-describedby={id}
                        className="inline-flex cursor-help items-center gap-1.5 rounded-md border bg-card px-2 py-1 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Icon className="size-4 text-brand" />
                        {f.label}
                      </span>
                      <span role="tooltip" id={id} className="tip-body">
                        {f.tip}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-5 flex items-center justify-between border-t pt-4 text-2xl font-semibold tracking-tight tabular-nums">
                {offers.website.price}
                <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-1" />
              </p>
            </article>

            <article className="border-beam flex h-full flex-col rounded-xl border border-brand/40 bg-brand-bg p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-lg font-semibold">{offers.bundle.title}</p>
                <span className="rounded-full bg-background px-2.5 py-0.5 text-xs font-medium text-brand">{offers.bundle.saving}</span>
              </div>
              <ul className="mt-4 flex-1 space-y-2 text-sm" aria-label="Состав комплекса">
                {offers.bundle.items.map((item) => (
                  <li key={item.title} className="flex items-center justify-between gap-3">
                    <Link href={item.href} className="inline-flex items-center gap-2 hover:text-brand">
                      <Check className="size-4 shrink-0 text-brand" />
                      <span>{item.title}</span>
                    </Link>
                    <span className="shrink-0 tabular-nums text-muted-foreground">{item.price}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-brand/20 pt-4">
                <p className="flex flex-wrap items-baseline gap-x-3 text-2xl font-semibold tracking-tight tabular-nums">
                  {offers.bundle.price}
                  <s className="text-base font-normal text-muted-foreground decoration-2">{offers.bundle.oldPrice}</s>
                </p>
                <Button asChild size="sm">
                  <Link href="/brief/">
                    Получить план и смету <ArrowRight />
                  </Link>
                </Button>
              </div>
            </article>
          </div>

          <div className="mt-8 text-center">
            <Button asChild variant="outline">
              <Link href="/services/">
                Все услуги <ArrowRight />
              </Link>
            </Button>
          </div>
        </Container>
      </Section>

      <PositioningSection />

      <Section id="support" className="scroll-mt-14 border-t bg-card">
        <Container>
          <div className="mx-auto max-w-3xl text-center">
            <Eyebrow>Администрирование</Eyebrow>
            <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
              Сайт с администрированием: каждый месяц видно, что он приносит
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Мы отказываемся от мертворождённых сайтов «для галочки» и работаем только с проектами, где сайт стабильно растит присутствие в интернете и с каждым месяцем приводит больше бесплатных заявок.
            </p>
            <SupportBillingToggle compact className="mt-8" />
          </div>

          <ol className="mt-10 grid gap-10 rounded-2xl border bg-background p-5 sm:p-6 lg:grid-cols-4 lg:gap-9">
            {GROWTH_TIMELINE.map((stage, index) => (
              <li key={stage.period} className="relative">
                <p className="font-mono text-xs font-semibold text-brand">{stage.period}</p>
                <p className="mt-2 font-semibold">{stage.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{stage.text}</p>
                {index < GROWTH_TIMELINE.length - 1 && (
                  <ArrowRight
                    aria-hidden="true"
                    className="absolute -bottom-7 left-1/2 size-4 -translate-x-1/2 rotate-90 text-brand lg:top-1 lg:-right-6 lg:bottom-auto lg:left-auto lg:translate-x-0 lg:rotate-0"
                  />
                )}
              </li>
            ))}
          </ol>
        </Container>
      </Section>

      <Section id="cases" className="scroll-mt-14 border-t">
        <Container>
          <Eyebrow className="text-center">Кейсы</Eyebrow>
          <h2 className="mx-auto max-w-3xl text-center text-3xl font-semibold tracking-tight">Подробные разборы проектов за 2026</h2>
          <p className="mx-auto mt-4 max-w-2xl text-center text-muted-foreground">
            Задача, решения, этапы и результат — на примерах сайтов и продуктов последних лет.
          </p>
          <CaseStack cases={caseStudies} />

          <h3 className="mt-20 text-center text-2xl font-semibold tracking-tight">Список проектов за {latest.year}</h3>
          <div className="mx-auto max-w-3xl">
            <ProjectList year={latest.year} items={latest.items} />
            <ShowAll count={casesCount}>
              {earlier.map((y) => (
                <ProjectList key={y.year} year={y.year} items={y.items} />
              ))}
            </ShowAll>
          </div>
        </Container>
      </Section>

      {/* 6. Статьи блога и новостной дайджест — одна секция с вкладками */}
      <Section id="fresh" className="scroll-mt-14 border-t bg-card">
        <Container>
          <Eyebrow className="text-center">Блог и дайджест</Eyebrow>
          <h2 className="mx-auto max-w-3xl text-center text-3xl font-semibold tracking-tight">Свежие материалы</h2>
          <FreshTabs
            label="Статьи и дайджест"
            tabs={[
              {
                id: "blog",
                label: "Статьи",
                panel: (
                  <>
                    <p className="mx-auto mt-4 max-w-2xl text-center text-muted-foreground">
                      Разборы и сравнения сервисов для SEO, GEO и разработки сайтов.
                    </p>
                    <div className="mt-8 grid gap-6 sm:grid-cols-3">
                      {posts.map((p) => (
                        <Link key={p.slug} href={`/blog/${p.slug}/`} className="card group flex flex-col overflow-hidden rounded-xl border bg-background hover:bg-accent">
                          {p.cover && <img src={p.cover} alt="" loading="lazy" width={1200} height={630} className="aspect-[40/21] w-full border-b object-cover" />}
                          <div className="flex flex-1 flex-col p-5">
                            <p className="text-sm text-muted-foreground">{formatDate(p.date)}</p>
                            <h3 className="mt-2 text-lg font-semibold leading-snug group-hover:text-brand">{p.title}</h3>
                            <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{p.description}</p>
                          </div>
                        </Link>
                      ))}
                    </div>
                    <div className="mt-10 text-center">
                      <Button asChild variant="outline">
                        <Link href="/blog/">
                          Все статьи <ArrowRight />
                        </Link>
                      </Button>
                    </div>
                  </>
                ),
              },
              {
                id: "digest",
                label: "Дайджест",
                panel: (
                  <>
                    <p className="mx-auto mt-4 max-w-2xl text-center text-muted-foreground">
                      Главное за день из 41 первоисточника по ИИ, вебу, гаджетам и венчуру — без дублей и рекламы.
                    </p>
                    {digests.length > 0 && (
                      <div className="mt-8 grid gap-6 sm:grid-cols-3">
                        {digests.map((d) => (
                          <Link key={d.slug} href={`/digest/${d.slug}/`} className="card group flex flex-col overflow-hidden rounded-xl border bg-background hover:bg-accent">
                            {d.cover && <img src={d.cover} alt="" loading="lazy" referrerPolicy="no-referrer" className="aspect-[40/21] w-full border-b object-cover" />}
                            <div className="flex flex-1 flex-col p-5">
                              <p className="text-sm text-muted-foreground">
                                {formatDate(d.date)}
                                {d.count > 0 && <> · {d.count} сюж.</>}
                              </p>
                              <h3 className="mt-2 text-lg font-semibold leading-snug group-hover:text-brand">{d.title}</h3>
                              <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{d.description}</p>
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                    <div className="mt-10 text-center">
                      <Button asChild variant="outline">
                        <Link href="/digest/">
                          Все выпуски <ArrowRight />
                        </Link>
                      </Button>
                    </div>
                  </>
                ),
              },
            ]}
          />
        </Container>
      </Section>

      <Section id="faq" className="border-t">
        <Container className="max-w-3xl">
          <h2 className="text-3xl font-semibold tracking-tight">Вопросы о сайтах и продвижении</h2>
          <div className="mt-5 divide-y border-y">
            {homeFaq.map(({ q, a }) => (
              <details key={q} className="py-3">
                <summary className="cursor-pointer">
                  <h3 className="inline font-medium">{q}</h3>
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{a}</p>
              </details>
            ))}
          </div>
          <p className="mt-5 text-sm text-muted-foreground">
            Автор страницы{" "}<Link href="/about/" className="underline underline-offset-4">{site.person}</Link>,
            специалист по разработке сайтов и продвижению в нейросетях.
          </p>
        </Container>
      </Section>

      {/* 8. Лид-магнит с формой заявки */}
      <Cta offer="site" center />
    </>
  );
}
