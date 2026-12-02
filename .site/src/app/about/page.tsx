import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Handshake } from "lucide-react";
import { Container, Eyebrow, Section } from "@/components/container";
import { StoryCarousel } from "@/components/story-carousel";
import { Cta } from "@/components/cta";
import { Button } from "@/components/ui/button";
import { JsonLd } from "@/components/json-ld";
import { breadcrumbs, graph } from "@/lib/schema";
import { aboutPartners, story } from "@/lib/story";

export const metadata: Metadata = {
  title: "О нас — история Никиты Алимпиева и партнёры студии NikAlimp",
  description: "Путь Никиты Алимпиева по годам и странам, подход к созданию AI-Ready сайтов и проверенные партнёры по дизайну, разработке, безопасности и маркетингу.",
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
  return (
    <>
      <JsonLd data={graph(breadcrumbs([{ name: "Главная", path: "/" }, { name: "О нас", path: "/about/" }]))} />

      <Section className="pt-14 sm:pt-20">
        <Container className="max-w-3xl text-center">
          <Eyebrow>О нас</Eyebrow>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">
            Умение адаптироваться — главный навык
          </h1>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
            Каждый год я меняю страны, тестирую новые форматы и усиливаю систему разработки сайтов: от первых проектов на Tilda в Екатеринбурге до международных стартапов, AI-native витрин и собственной команды из 14 ИИ-агентов и профильных партнёров.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg">
              <Link href="/account/">Зарегистрироваться в кабинете <ArrowRight /></Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/cases/">Смотреть кейсы</Link>
            </Button>
          </div>
        </Container>
      </Section>

      {/* Сторителлинг по годам с флагами стран */}
      <Section id="story" className="scroll-mt-14 overflow-hidden border-t bg-card">
        <Container>
          <Eyebrow className="text-center">История</Eyebrow>
          <h2 className="mx-auto max-w-3xl text-center text-3xl font-semibold tracking-tight">Путь по годам и странам</h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-sm text-muted-foreground">
            Листайте карточки по годам — в каждой отмечены страны, ключевые этапы и проекты того периода.
          </p>
          <StoryCarousel steps={story} />
        </Container>
      </Section>

      {/* Партнёры */}
      <Section id="partners" className="scroll-mt-14 border-t">
        <Container>
          <div className="mx-auto max-w-2xl text-center">
            <Eyebrow>Команда и сеть</Eyebrow>
            <h2 className="text-3xl font-semibold tracking-tight">Партнёры по направлениям</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              На сложных проектах подключаю проверенных специалистов, с которыми уже прошли не один запуск. За каждую рекомендацию и участок работы отвечаю лично.
            </p>
          </div>

          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {aboutPartners.map((p) => (
              <li key={p.name} className="card flex flex-col justify-between rounded-xl border bg-card p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex size-10 items-center justify-center rounded-full border bg-brand-bg font-mono text-xs font-semibold text-brand">
                      {initials(p.name)}
                    </span>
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
                    ) : (
                      <Handshake className="size-4 text-muted-foreground/50" />
                    )}
                  </div>
                  <p className="mt-4 text-base font-semibold">{p.name}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{p.role}</p>
                </div>
              </li>
            ))}
          </ul>
        </Container>
      </Section>

      <Cta offer="site" center />
    </>
  );
}
