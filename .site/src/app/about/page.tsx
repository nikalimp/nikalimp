import { agentCount } from "@/lib/office";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Handshake, Send } from "lucide-react";
import { AchievementStories } from "@/components/achievement-stories";
import { Container, Eyebrow, Section } from "@/components/container";
import { OfficeBuilding } from "@/components/office-building";
import { StoryCarousel } from "@/components/story-carousel";
import { Cta } from "@/components/cta";
import { JsonLd } from "@/components/json-ld";
import { achievements } from "@/lib/achievements";
import { cv } from "@/lib/cv";
import { breadcrumbs, graph } from "@/lib/schema";
import { site } from "@/lib/site";
import { getPartners, partnerPath, telegramHandle } from "@/lib/partner-catalog";
import { story } from "@/lib/story";

export const metadata: Metadata = {
  title: "О нас — история Никиты Алимпиева, резюме и партнёры NikAlimp",
  description: "Путь Никиты Алимпиева по годам, резюме, подход к AI-Ready сайтам и проверенные партнёры по дизайну, разработке и маркетингу.",
  alternates: { canonical: "/about/" },
};

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

export default function AboutPage() {
  const partners = getPartners();
  return (
    <>
      <JsonLd data={graph(breadcrumbs([{ name: "Главная", path: "/" }, { name: "О нас", path: "/about/" }]))} />

      <Section className="overflow-hidden pt-14 sm:pt-20">
        <Container>
          <div className="mx-auto max-w-3xl text-center">
            <Eyebrow>О нас</Eyebrow>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">
              Умение адаптироваться — главный навык
            </h1>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
              Каждый год я меняю страны, тестирую новые форматы и усиливаю систему разработки сайтов: от первых проектов на Tilda в Екатеринбурге до международных стартапов, AI-native витрин и собственной команды из {agentCount} ИИ-агентов и профильных партнёров.
            </p>
          </div>
          <StoryCarousel steps={story} />
        </Container>
      </Section>

      {/* Резюме — перенесено со страницы «Контакты» */}
      <Section id="cv" className="scroll-mt-20 border-t bg-card">
        <Container className="max-w-3xl">
          <Eyebrow>Резюме</Eyebrow>
          <h2 className="text-2xl font-semibold tracking-tight">{site.person} — {cv.role}</h2>
          <p className="mt-2 text-muted-foreground">{cv.tagline} · {cv.location}</p>
          {cv.about.map((t) => (
            <p key={t.slice(0, 24)} className="mt-4 leading-relaxed">{t}</p>
          ))}

          <h3 className="mt-10 text-lg font-semibold">Опыт</h3>
          <ol className="mt-4 divide-y rounded-xl border bg-background">
            {cv.experience.map((e) => (
              <li key={e.company + e.period} className="p-5">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
                  <p className="font-medium">{e.role} · {e.company}<span className="font-normal text-muted-foreground">, {e.place}</span></p>
                  <p className="shrink-0 text-sm tabular-nums text-muted-foreground">{e.period}</p>
                </div>
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm leading-relaxed text-muted-foreground">
                  {e.points.map((pt) => <li key={pt}>{pt}</li>)}
                </ul>
              </li>
            ))}
          </ol>

          <h3 className="mt-10 text-lg font-semibold">Клиенты</h3>
          <p className="mt-3 text-muted-foreground">{cv.clients.join(", ")}. Кейсы — на странице <Link href="/cases/" className="text-brand hover:underline">«Кейсы»</Link>.</p>

          <h3 className="mt-10 text-lg font-semibold">Навыки</h3>
          <dl className="mt-4 divide-y rounded-xl border bg-background text-sm">
            {cv.skills.map((g) => (
              <div key={g.group} className="flex flex-col gap-1 p-4 sm:flex-row sm:gap-6"><dt className="w-48 shrink-0 text-muted-foreground">{g.group}</dt><dd>{g.items.join(", ")}</dd></div>
            ))}
          </dl>

          <h3 className="mt-10 text-lg font-semibold">Образование</h3>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-muted-foreground">
            {cv.education.map((e) => <li key={e}>{e}</li>)}
          </ul>

          <h3 className="mt-10 text-lg font-semibold">Как развивается сайт</h3>
          <p className="mt-3 text-muted-foreground">Что уже вышло — в <Link href="/updates/" className="text-brand hover:underline">обновлениях</Link>, что в работе — в <Link href="/backlog/" className="text-brand hover:underline">бэклоге</Link>. Как мы считаем видимость в нейросетях — в <Link href="/methodology/" className="text-brand hover:underline">методике замеров</Link>.</p>

          <h3 className="mt-10 text-lg font-semibold">Сертификаты и награды</h3>
          <p className="mt-2 mb-5 text-sm text-muted-foreground">Нажмите, чтобы посмотреть документы</p>
          <AchievementStories groups={achievements} />
        </Container>
      </Section>

      {/* Интерактивное здание с архитектурой ИИ-агентов — перенесено с главной */}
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

      {/* Партнёры */}
      <Section id="partners" className="scroll-mt-14">
        <Container>
          <div className="mx-auto max-w-2xl text-center">
            <Eyebrow>Команда и сеть</Eyebrow>
            <h2 className="text-3xl font-semibold tracking-tight">Партнёры по направлениям</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              На сложных проектах подключаю проверенных специалистов, с которыми уже прошли не один запуск. За каждую рекомендацию и участок работы отвечаю лично.
            </p>
          </div>

          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {partners.map((p) => {
              const tgHandle = p.telegram ? telegramHandle(p.telegram) : null;
              return (
                <li key={p.name} className="card flex flex-col justify-between rounded-xl border bg-card p-5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      {p.photo ? (
                        <img
                          src={p.photo}
                          alt={p.name}
                          width={44}
                          height={44}
                          loading="lazy"
                          className="size-11 rounded-full border object-cover"
                        />
                      ) : (
                        <span className="flex size-11 items-center justify-center rounded-full border bg-brand-bg font-mono text-xs font-semibold text-brand">
                          {initials(p.name)}
                        </span>
                      )}
                      {p.site ? (
                        <a
                          href={p.site}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-brand"
                        >
                          {p.site.replace(/^https?:\/\//, "")}
                          <ArrowUpRight className="size-3.5" />
                        </a>
                      ) : !p.telegram ? (
                        <Handshake className="size-4 text-muted-foreground/50" />
                      ) : null}
                    </div>
                    <p className="mt-4 text-base font-semibold"><Link href={partnerPath(p.slug)} className="hover:text-brand">{p.name}</Link></p>
                    <p className="mt-1 text-sm text-muted-foreground">{p.role}</p>
                  </div>
                  {p.telegram && tgHandle && (
                    <a
                      href={p.telegram}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-brand hover:underline"
                    >
                      <Send className="size-3.5" />
                      {tgHandle}
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="mt-8 text-center text-sm">
            <Link href="/partners/catalog/" className="font-medium text-brand hover:underline">Каталог партнёров с фильтром по специализации</Link>
          </p>
        </Container>
      </Section>

      <Cta offer="site" center />
    </>
  );
}
