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
import { WorkflowSection } from "@/components/workflow-section";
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
  { q: "Можно не показывать проект в портфолио?", a: "Можно. Я собираю портфолио и делюсь кейсами, чтобы продвигаться самому, поэтому режим инкогнито стоит ×2 к цене проекта." },
  { q: "Что будет после запуска?", a: `Я администрирую все проекты: ежемесячные отчёты, новые инструменты и 2 бесплатные итерации правок в год. Первый год входит в стоимость, дальше — ${support.price}.` },
  { q: "Что такое GEO-продвижение?", a: "GEO (Generative Engine Optimization) — оптимизация сайта, контента и внешних упоминаний, чтобы нейросети вроде ChatGPT, Алисы AI, GigaChat и Perplexity упоминали и рекомендовали вас в своих ответах." },
  { q: "Какие нейросети важны в России?", a: "В первую очередь Алиса AI и нейропоиск Яндекса — они опираются на индекс Яндекса. Дальше GigaChat и DeepSeek, а для B2B и IT-аудитории — ChatGPT, Perplexity, Gemini и Claude." },
  { q: "Сколько ждать результат в нейросетях?", a: "Первые сигналы обычно появляются через 1⁠–⁠3 месяца, устойчивое присутствие в ответах — через 3⁠–⁠6 месяцев. Результат измеряем каждый месяц по пулу запросов." },
];

const eyebrowTips = [
  { label: "SEO", href: "/glossary/seo/", tip: "Search Engine Optimization: позиции сайта в выдаче Яндекса и Google" },
  { label: "GEO", href: "/glossary/geo/", tip: "Generative Engine Optimization: упоминания и рекомендации в ответах нейросетей" },
  { label: "AEO", href: "/glossary/aeo/", tip: "Answer Engine Optimization: попадание в быстрые ответы поиска и голосовых помощников" },
];

const HOW_IT_WORKS = [
  { n: "01", title: "Регистрация за 15 секунд", text: "Вход по одноразовому коду в Telegram-боте без паролей и писем." },
  { n: "02", title: "Единый аудит сайта", text: "За 10 секунд проверяем технику, SEO-индексацию и готовность к нейросетям." },
  { n: "03", title: "План роста и внедрение", text: "Получаете чеклист приоритетных правок, аналитику и контент-завод в кабинете." },
];

const PROOF_STATS = [
  { value: `${casesCount + 10}+`, label: "проектов запущено" },
  { value: "8,7 / 10", label: "средний балл geo-check" },
  { value: "3–14 дней", label: "от брифа до релиза" },
  { value: "14", label: "ИИ-агентов в системе" },
];

const supportCards = [
  { icon: BarChart3, title: "Ежемесячные отчёты", text: "Посещаемость, заявки, позиции в поиске и упоминания в нейросетях. Видно, сколько сайт приносит." },
  { icon: Sparkles, title: "Внедрение новых инструментов", text: "Появился полезный сервис или формат — подключаю его к вашему сайту, пока конкуренты присматриваются." },
  { icon: PencilRuler, title: "2 бесплатные итерации правок в год", text: "Обновить тексты, цены, фото или блоки — без отдельной сметы." },
];

const bonuses = [
  { icon: Handshake, title: "Нетворкинг", text: "Я знаю многих хороших людей и со всеми поддерживаю связь. Порекомендую подрядчиков, партнёров и клиентов — и отвечаю за каждую рекомендацию." },
  { icon: UserRoundSearch, title: "Знакомство с собой", text: "Всё начинается с распаковки. Я люблю психологию, поэтому вместе мы выявим сильные стороны вашей личности или бизнеса." },
  { icon: Palette, title: "Единый стиль", text: "Все проекты, созданные в партнёрстве, выполнены в одном стиле и с вниманием к деталям: сайт, визитка, соцсети." },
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
            Продвижение сайтов
            <br />
            в ответах нейросетей
          </h1>

          <p style={{ animationDelay: "260ms" }} className="hero-in mt-5 max-w-xl text-base text-muted-foreground sm:text-lg">
            Зарегистрируйся в личном кабинете и получи GEO-аудит бесплатно
          </p>

          <HeroSiteForm />
          <AccountPreview />
        </Container>

        <LogoMarquee />
      </Section>

      {/* Как это работает за 3 шага */}
      <Section className="border-t py-14 sm:py-16">
        <Container>
          <div className="grid gap-4 md:grid-cols-3">
            {HOW_IT_WORKS.map((s) => (
              <div key={s.n} className="rounded-xl border bg-card p-5">
                <span className="font-mono text-xs font-semibold text-brand">{s.n}</span>
                <p className="mt-2 text-base font-semibold">{s.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
              </div>
            ))}
          </div>
        </Container>
      </Section>

      {/* 2. Чистая SaaS-схема 3 этапов (Стратегия → Разработка → Продвижение), пиксельное здание на /agents/ */}
      <Section id="office" className="scroll-mt-14 border-t bg-card">
        <Container>
          <div className="mx-auto mb-10 max-w-2xl text-center">
            <Eyebrow>Архитектура студии</Eyebrow>
            <h2 className="text-3xl font-semibold tracking-tight">Как работает система из 14 ИИ-агентов</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Три последовательных этапа ведут сайт от стратегии и сборки до стабильного трафика из поиска и нейросетей.
            </p>
          </div>
          <WorkflowSection />
        </Container>
      </Section>

      {/* 3. Секция про сайты: выбор типа сайта + преимущества администрирования */}
      <Section id="sites" className="scroll-mt-14 border-t">
        <Container>
          <div className="mx-auto max-w-3xl text-center">
            <Eyebrow>Разработка</Eyebrow>
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              AI-native сайты для людей и нейросетей
            </h2>
            <p className="mt-4 text-muted-foreground">
              Каждый сайт собран так, чтобы его понимали и клиенты, и ChatGPT с Алисой AI. Выберите формат под вашу задачу.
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
                Обсудить проект <ArrowRight />
              </a>
            </Button>
          </div>

          <div className="mt-16">
            <h3 className="mx-auto max-w-3xl text-center text-2xl font-semibold tracking-tight sm:text-3xl">
              Сайт с администрированием: каждый месяц видно, что он приносит
            </h3>
            <p className="mx-auto mt-3 max-w-2xl text-center text-sm text-muted-foreground sm:text-base">
              Я администрирую все проекты, потому что сайт должен приводить заявки, а не просто существовать. Первый год входит в стоимость, дальше — {support.price}.
            </p>

            <div className="mt-8 grid gap-4 sm:grid-cols-3">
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
          </div>
        </Container>
      </Section>

      {/* 4. Кейсы (полоса цифр + ALYMP + список проектов + добавочный блок записи на консультацию) */}
      <Section id="cases" className="scroll-mt-14 border-t bg-card">
        <Container>
          <div className="mb-12 grid grid-cols-2 gap-3 rounded-2xl border bg-background p-5 sm:grid-cols-4">
            {PROOF_STATS.map((st) => (
              <div key={st.label} className="text-center">
                <p className="text-2xl font-semibold tracking-tight tabular-nums text-brand sm:text-3xl">{st.value}</p>
                <p className="mt-1 text-xs text-muted-foreground">{st.label}</p>
              </div>
            ))}
          </div>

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

      {/* 5. Последние статьи блога */}
      <Section className="border-t">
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
