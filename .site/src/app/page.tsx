import { Fragment } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Factory,
  Handshake,
  LayoutDashboard,
  Newspaper,
  Package,
  Palette,
  PencilRuler,
  QrCode,
  Send,
  Sparkles,
  UserRound,
  UserRoundSearch,
} from "lucide-react";
import { getCaseStudies } from "@/lib/case-studies";
import { formatDate, getPosts } from "@/lib/posts";
import { cases, casesCount } from "@/lib/cases";
import { offers, support } from "@/lib/offers";
import { processFaq } from "@/lib/process";
import { faqSchema, graph } from "@/lib/schema";
import { CaseStack } from "@/components/case-stack";
import { ProjectList } from "@/components/project-list";
import { ShowAll } from "@/components/show-all";
import { LogoMarquee } from "@/components/logo-marquee";
import { AccountPreview } from "@/components/account-preview";
import { HeroSiteForm } from "@/components/hero-site-form";
import { OfficeBuilding } from "@/components/office-building";
import { PositioningSection } from "@/components/positioning-section";
import { ConsultationBanner } from "@/components/booking-modal";
import { Container, Eyebrow, Section } from "@/components/container";
import { Button } from "@/components/ui/button";
import { JsonLd } from "@/components/json-ld";
import { Cta } from "@/components/cta";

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

const eyebrowTips = [
  { label: "SEO", href: "/glossary/seo/", tip: "Search Engine Optimization: позиции сайта в выдаче Яндекса и Google" },
  { label: "GEO", href: "/glossary/geo/", tip: "Generative Engine Optimization: упоминания и рекомендации в ответах нейросетей" },
  { label: "AEO", href: "/glossary/aeo/", tip: "Answer Engine Optimization: попадание в быстрые ответы поиска и голосовых помощников" },
];

const supportCards = [
  { icon: BarChart3, title: "Ежемесячные отчёты", text: "Посещаемость, заявки, позиции в поиске и упоминания в нейросетях. Каждый месяц видно, сколько сайт приносит." },
  { icon: Sparkles, title: "Внедрение новых инструментов", text: "Появился полезный сервис или формат — подключаем его к вашему сайту, пока конкуренты присматриваются." },
  { icon: PencilRuler, title: "2 бесплатные итерации правок в год", text: "Обновить тексты, цены, фото или блоки — без отдельной сметы." },
];

const bonuses = [
  { icon: Handshake, title: "Нетворкинг", text: "У нас сильная сеть проверенных подрядчиков, партнёров и клиентов — рекомендуем нужных людей и отвечаем за каждую рекомендацию." },
  { icon: UserRoundSearch, title: "Распаковка смыслов", text: "Всё начинается с глубокого интервью: вместе выявляем сильные стороны вашей личности или бизнеса и переводим их в оффер." },
  { icon: Palette, title: "Единый стиль", text: "Все точки контакта выполнены в одном стиле и с вниманием к деталям: сайт, QR-визитка, личный кабинет и соцсети." },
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

export default function Home() {
  return (
    <>
      <JsonLd data={graph(faqSchema([...faq, ...processFaq]))} />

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

          <HeroSiteForm />
          <AccountPreview />
        </Container>

        <LogoMarquee />
      </Section>

      {/* 1.5. Новая секция позиционирования: Обычный vs AI-Ready + ответы ИИ До/После */}
      <PositioningSection />

      {/* 2. Интерактивное здание с архитектурой ИИ-агентов во всю ширину секции */}
      <section id="office" aria-label="Архитектура студии NikAlimp" className="px-sky relative scroll-mt-14 overflow-hidden border-y">
        <Container className="relative z-10 pt-14 text-center sm:pt-20">
          <div className="mx-auto max-w-2xl">
            <Eyebrow>Архитектура студии</Eyebrow>
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">ИИ-агенты команды NikAlimp</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              15 специализированных ИИ-агентов, которые ведут сайты от брифа и дизайн-системы до GEO-замеров, контент-завода и мониторинга 24/7. У каждого — своя зона ответственности и набор подключённых плагинов.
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
              <a href="#lead">
                Получить план сайта и смету <ArrowRight />
              </a>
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

      {/* 4. Отдельная секция про администрирование и 1-й год SEO/GEO/AEO в стоимости */}
      <Section id="support" className="scroll-mt-14 border-t bg-card">
        <Container>
          <div className="mx-auto max-w-3xl text-center">
            <Eyebrow>Сопровождение и рост</Eyebrow>
            <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
              Сайт с администрированием: каждый месяц видно, что он приносит
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Мы отказываемся от мертворождённых сайтов «для галочки» и работаем только с проектами, где сайт стабильно растит присутствие в интернете и с каждым месяцем приводит больше бесплатных заявок.
            </p>
            <div className="mt-6 inline-flex flex-wrap items-center justify-center gap-2 rounded-xl border border-brand/40 bg-brand-bg px-4 py-2.5 text-sm font-medium text-foreground">
              <Sparkles className="size-4 shrink-0 text-brand" />
              <span>Первый год администрирования и SEO / GEO / AEO-продвижения уже включён в стоимость проекта</span>
              <span className="text-muted-foreground">· дальше — {support.price}</span>
            </div>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {[...supportCards, ...bonuses].map((c) => (
              <div key={c.title} className="card rounded-xl border bg-background p-6">
                <span className="card-icon inline-flex size-10 items-center justify-center rounded-lg bg-brand-bg text-brand">
                  <c.icon className="size-5" />
                </span>
                <p className="mt-4 font-semibold">{c.title}</p>
                <p className="mt-2 text-sm text-muted-foreground">{c.text}</p>
              </div>
            ))}
          </div>

          {/* Что вы увидите по месяцам + Кому не подойдёт (best practice GAEO / Carambola) */}
          <div className="mt-10 grid gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border bg-background p-6 lg:col-span-7">
              <p className="font-mono text-xs uppercase tracking-wider text-brand">Динамика результата</p>
              <h3 className="mt-2 text-xl font-semibold tracking-tight">Что вы увидите по месяцам</h3>
              <ol className="mt-5 grid gap-4 sm:grid-cols-2">
                {GROWTH_TIMELINE.map((st) => (
                  <li key={st.period} className="rounded-xl border bg-card p-4">
                    <p className="font-mono text-xs font-semibold text-brand">{st.period}</p>
                    <p className="mt-1 font-medium">{st.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{st.text}</p>
                  </li>
                ))}
              </ol>
            </div>

            <div className="rounded-2xl border bg-background p-6 lg:col-span-5">
              <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Честный фильтр</p>
              <h3 className="mt-2 text-xl font-semibold tracking-tight">Кому мы не подойдём</h3>
              <ul className="mt-5 space-y-3 text-sm text-muted-foreground">
                {NOT_FOR.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-muted-foreground/60" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Container>
      </Section>

      {/* 5. Кейсы (ALYMP + список проектов + блок записи на консультацию) */}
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

          <div id="consultation" className="mt-16 scroll-mt-16">
            <ConsultationBanner />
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

      {/* 6. Лид-магнит с формой заявки */}
      <Cta offer="site" center />
    </>
  );
}
