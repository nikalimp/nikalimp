import { Fragment } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Factory,
  LayoutDashboard,
  Newspaper,
  Package,
  Palette,
  QrCode,
  Send,
  Sparkles,
  UserRound,
  X,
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
import { site } from "@/lib/site";

const featureIcons = {
  design: Palette,
  qr: QrCode,
  pack: Package,
  parser: Send,
  account: UserRound,
  admin: LayoutDashboard,
  factory: Factory,
  press: Newspaper,
};

const faq = [
  { q: "Сколько стоит личный сайт?", a: `${offers.personal.price}: эксклюзивный дизайн, упаковка продуктов и услуг, парсер заявок в Telegram и QR-визитка. Первый год администрирования входит в стоимость.` },
  { q: "Что входит в корпоративный сайт?", a: `${offers.corporate.price}: сайт с админ-панелью и личным кабинетом, контент-завод — блог, который пишется и публикуется по плану, — и публикации о компании во внешних ресурсах. Личный и корпоративный сайт вместе — ${offers.bundle.price}.` },
  { q: "Можно не показывать проект в портфолио?", a: "Можно. Мы собираем портфолио и делимся кейсами, чтобы показывать живые результаты, поэтому режим инкогнито стоит ×2 к цене проекта." },
  { q: "Что будет после запуска?", a: `Мы администрируем все проекты: ежемесячные отчёты, новые инструменты и 2 бесплатные итерации правок в год. Первый год входит в стоимость, дальше — ${support.price}.` },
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

const NOT_FOR = [
  "Нужны заявки «завтра» — для мгновенного теста лучше контекстная реклама, органика и GEO работают вдолгую",
  "Сайт нужен «для галочки» без обновлений, кейсов и развития после запуска",
  "Нужна «гарантия первого места» в ChatGPT или Яндексе — мы гарантируем объём работ и качество кода, а не алгоритмы третьих сторон",
  "Нет одного часа в месяц, чтобы согласовать факты для статей и кейсов",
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
            NikAlimp разрабатывает сайты и помогает бизнесу появляться в ответах ChatGPT и Алисы. Введите адрес сайта, чтобы бесплатно проверить, как его читают поисковики и нейросети. Аудит покажет, какие страницы доступны для поиска и что исправить в первую очередь.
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

          <ul className="mt-10 grid gap-4 text-left md:grid-cols-2">
            {[offers.personal, offers.corporate].map((o) => (
              <li key={o.title} className="card group relative flex h-full flex-col rounded-xl border bg-background p-6">
                <p className="text-lg font-semibold">
                  <Link href={o.href} className="after:absolute after:inset-0 after:rounded-xl">
                    {o.title}
                  </Link>{" "}
                  <span className="text-muted-foreground">{o.audience}</span>
                </p>
                <ul className="offer-tips relative z-10 mt-4 flex flex-1 flex-wrap content-start gap-2" aria-label="Что внутри">
                  {o.features.map((f, i) => {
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
                  {o.price}
                  <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-1" />
                </p>
              </li>
            ))}
          </ul>

          <div className="border-beam mt-4 flex flex-col gap-4 rounded-xl border border-brand/40 bg-brand-bg p-5 text-left sm:flex-row sm:items-center sm:gap-6">
            <div className="flex-1">
              <p className="font-semibold">{offers.bundle.title}</p>
              <p className="mt-1 flex flex-wrap items-baseline gap-x-3 text-2xl font-semibold tracking-tight tabular-nums">
                {offers.bundle.price}
                <s className="font-normal text-muted-foreground decoration-2">{offers.bundle.oldPrice}</s>
              </p>
            </div>
            <Button asChild size="lg" className="h-auto min-h-11 shrink-0 whitespace-normal py-2.5">
              <Link href="/brief/">
                Получить план сайта и смету <ArrowRight />
              </Link>
            </Button>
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
            <div className="mt-6 inline-flex flex-wrap items-center justify-center gap-2 rounded-xl border border-brand/40 bg-brand-bg px-4 py-2.5 text-sm font-medium text-foreground">
              <Sparkles className="size-4 shrink-0 text-brand" />
              <span>Первый год администрирования и SEO / GEO / AEO-продвижения уже включён в стоимость проекта</span>
              <span className="text-muted-foreground">· со второго года — {support.price}</span>
            </div>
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

          <div className="mt-10">
            <h3 className="text-center text-xl font-semibold tracking-tight">Кому мы не подойдём</h3>
            <ul className="mt-5 grid gap-x-6 gap-y-4 text-sm leading-relaxed text-muted-foreground sm:grid-cols-2 lg:grid-cols-4">
              {NOT_FOR.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <X className="mt-0.5 size-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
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

      {/* 6. Последние статьи блога */}
      <Section className="border-t bg-card">
        <Container>
          <Eyebrow className="text-center">Блог</Eyebrow>
          <h2 className="mx-auto max-w-3xl text-center text-3xl font-semibold tracking-tight">Последние статьи</h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-3">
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
        </Container>
      </Section>

      {/* 7. Новостной дайджест */}
      <Section id="digest" className="border-t">
        <Container>
          <Eyebrow className="text-center">Ежедневный обзор</Eyebrow>
          <h2 className="mx-auto max-w-3xl text-center text-3xl font-semibold tracking-tight">Новостной дайджест</h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">
            Главное за день из 41 первоисточника по ИИ, вебу, гаджетам и венчуру — без дублей и рекламы.
          </p>
          {digests.length > 0 && (
            <div className="mt-10 grid gap-6 sm:grid-cols-3">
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
