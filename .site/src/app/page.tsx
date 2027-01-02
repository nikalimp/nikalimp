import { Fragment } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getCaseStudies } from "@/lib/case-studies";
import { getDigests } from "@/lib/digests";
import { formatDate, getPosts } from "@/lib/posts";
import { cases, casesCount } from "@/lib/cases";
import { offers, support } from "@/lib/offers";
import { processFaq } from "@/lib/process";
import { faqSchema, graph, personId } from "@/lib/schema";
import { CaseStack } from "@/components/case-stack";
import { ProjectList } from "@/components/project-list";
import { ShowAll } from "@/components/show-all";
import { LogoMarquee } from "@/components/logo-marquee";
import { AccountPreview } from "@/components/account-preview";
import { HeroSiteForm } from "@/components/hero-site-form";
import { BundleSection } from "@/components/bundle-section";
import { ConsultationBanner } from "@/components/booking-modal";
import { GrowthRoadmap } from "@/components/growth-roadmap";
import { Container, Eyebrow, Section } from "@/components/container";
import { Button } from "@/components/ui/button";
import { JsonLd } from "@/components/json-ld";
import { Cta } from "@/components/cta";
import { SupportPlans } from "@/components/support-plans";
import { site } from "@/lib/site";

export const metadata = { authors: [{ name: site.person }] };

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

const caseStudies = getCaseStudies();
const [latest, ...earlier] = cases;
const posts = getPosts().slice(0, 3);
const digests = getDigests().slice(0, 5);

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
            Продвижение бизнеса{" "}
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

      {/* 2. Комплекс на год и два способа оплаты */}
      <BundleSection />

      {/* 3. Консультация: голубой фон у всей секции */}
      <Section id="consultation" className="scroll-mt-14 border-t bg-brand-bg">
        <Container>
          <ConsultationBanner />
        </Container>
      </Section>

      {/* 4. Администрирование: план на 12 месяцев, затем оплата и запись на звонок */}
      <Section id="support" className="scroll-mt-14 border-t">
        <Container>
          <div className="mx-auto max-w-3xl text-center">
            <Eyebrow>Администрирование</Eyebrow>
            <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
              Сайт растёт весь год, а вы видите это в кабинете
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Мы не делаем сайты «для галочки». После запуска ведём проект по плану: каждый этап добавляет новый источник трафика, а результат виден в цифрах.
            </p>
          </div>
          <GrowthRoadmap className="mt-12" />
          <SupportPlans moreLink className="mx-auto mt-14 max-w-4xl" />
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

      {/* 6. Новостной дайджест — лента в одну колонку, выше блога */}
      <Section id="digest" className="scroll-mt-14 border-t">
        <Container className="max-w-3xl">
          <Eyebrow className="text-center">Ежедневный обзор</Eyebrow>
          <h2 className="mx-auto text-center text-3xl font-semibold tracking-tight">Новостной дайджест</h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">
            Главное за день из 41 первоисточника по ИИ, вебу, гаджетам и венчуру — без дублей и рекламы.
          </p>
          {digests.length > 0 && (
            <ul className="mt-8 divide-y border-y">
              {digests.map((d) => (
                <li key={d.slug}>
                  <Link href={`/digest/${d.slug}/`} className="group flex items-start gap-4 py-4">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-muted-foreground">
                        {formatDate(d.date)}
                        {d.count > 0 && <> · {d.count} сюж.</>}
                      </p>
                      <h3 className="mt-1 font-semibold leading-snug group-hover:text-brand">{d.title}</h3>
                      <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{d.description}</p>
                    </div>
                    {d.cover && <img src={d.cover} width={112} height={84} alt="" loading="lazy" referrerPolicy="no-referrer" className="aspect-[4/3] w-20 shrink-0 rounded-md border object-cover sm:w-28" />}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-8 text-center">
            <Button asChild variant="outline">
              <Link href="/digest/">
                Все выпуски <ArrowRight />
              </Link>
            </Button>
          </div>
        </Container>
      </Section>

      {/* 7. Последние статьи блога */}
      <Section id="blog" className="scroll-mt-14 border-t bg-card">
        <Container>
          <Eyebrow className="text-center">Блог</Eyebrow>
          <h2 className="mx-auto max-w-3xl text-center text-3xl font-semibold tracking-tight">Последние статьи</h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">
            Разборы и сравнения сервисов для SEO, GEO и разработки сайтов.
          </p>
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

      {/* 8. Лид-магнит: аудит в личном кабинете */}
      <Cta offer="site" />
    </>
  );
}
