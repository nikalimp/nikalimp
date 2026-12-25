import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowUpRight } from "lucide-react";
import { getComparePairs, type Tool } from "@/lib/tools";
import { site } from "@/lib/site";
import { Container, Section } from "@/components/container";
import { Cta } from "@/components/cta";
import { offerForCategory } from "@/lib/lead-offers";
import { JsonLd } from "@/components/json-ld";
import { RussiaBadge, ToolMark, shortPrice } from "@/components/tool-parts";
import { breadcrumbs, faqSchema, graph } from "@/lib/schema";
import { startupPublication, startupPublicationPath } from "@/lib/startup-publication";

// «X vs Y»: собирается из двух расширенных карточек, когда один инструмент — аналог другого
const RUSSIA_SHORT = { ok: "работает без ограничений", vpn: "открывается только через VPN", card: "работает, но оплатить можно только зарубежной картой", "vpn-card": "доступен только с VPN и зарубежной картой", blocked: "не работает" } as const;

export function generateStaticParams() {
  const pairs = getComparePairs().map((x) => ({ pair: x.slug }));
  return pairs.length ? pairs : [{ pair: "none" }]; // статический экспорт требует хотя бы один адрес; «none» отдаёт 404
}

export async function generateMetadata({ params }: { params: Promise<{ pair: string }> }): Promise<Metadata> {
  const { pair } = await params;
  const x = getComparePairs().find((v) => v.slug === pair);
  if (!x) return {};
  const full = `${x.a.name} или ${x.b.name}: что выбрать`;
  const title = full.length < 30 ? `${full} в 2026 году` : full.length <= 52 ? full : `${x.a.name} или ${x.b.name}`;
  const description = `${x.a.name} и ${x.b.name}: сравнение цен, тарифов, работы из России, плюсов и минусов. Кому подходит каждый сервис и что выбрать в 2026 году.`.slice(0, 160);
  return { title, description, alternates: { canonical: `/tools/compare/${x.slug}/` } };
}

const md = (s: string) => <Markdown remarkPlugins={[remarkGfm]}>{s}</Markdown>;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const plain = (s: string) => s.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").trim();
const dot = (s: string) => (/[.!?…]$/.test(s) ? s : `${s}.`);

function buildVerdictPoints(t: Tool, other: Tool): string[] {
  const pts: string[] = [];
  if (t.verdict.forWhom) pts.push(dot(cap(plain(t.verdict.forWhom))));
  if (t.card.russia === "ok" && other.card.russia && other.card.russia !== "ok") {
    pts.push("Важна работа из России без VPN и зарубежной карты.");
  }
  if (t.pros[0]) pts.push(dot(cap(plain(t.pros[0]))));
  if (t.verdict.summary && pts.length < 3) pts.push(dot(cap(plain(t.verdict.summary))));
  return [...new Set(pts)].slice(0, 3);
}

function buildCompareFaq(a: Tool, b: Tool): { q: string; a: string }[] {
  const faq: { q: string; a: string }[] = [];

  const choiceParts = [
    a.verdict.forWhom && `${a.name} подходит, если ${a.verdict.forWhom.replace(/^.(?=[а-яёa-z])/, (c) => c.toLowerCase())}`,
    b.verdict.forWhom && `${b.name} выбирают, если ${b.verdict.forWhom.replace(/^.(?=[а-яёa-z])/, (c) => c.toLowerCase())}`,
  ].filter(Boolean).map((s) => dot(plain(s as string)));
  if (choiceParts.length) {
    faq.push({ q: `Что выбрать: ${a.name} или ${b.name}?`, a: choiceParts.join(" ") });
  }

  if (a.card.russia || b.card.russia) {
    const ruParts = [
      a.card.russia && `${a.name} ${RUSSIA_SHORT[a.card.russia]}.`,
      b.card.russia && `${b.name} ${RUSSIA_SHORT[b.card.russia]}.`,
    ].filter(Boolean);
    faq.push({ q: `Как ${a.name} и ${b.name} работают из России?`, a: ruParts.join(" ") });
  }

  const priceA = shortPrice(a);
  const priceB = shortPrice(b);
  if (priceA || priceB || a.card.free || b.card.free) {
    const pParts = [
      (priceA || a.card.free) && `${a.name}: ${[priceA && `тарифы — ${priceA}`, a.card.free && `бесплатный план — ${a.card.free}`].filter(Boolean).join("; ")}.`,
      (priceB || b.card.free) && `${b.name}: ${[priceB && `тарифы — ${priceB}`, b.card.free && `бесплатный план — ${b.card.free}`].filter(Boolean).join("; ")}.`,
    ].filter(Boolean);
    faq.push({ q: `Чем отличаются цены и бесплатные планы ${a.name} и ${b.name}?`, a: pParts.join(" ") });
  }

  if (a.card.ruLang || b.card.ruLang || a.card.platforms.length || b.card.platforms.length) {
    const lpParts = [
      `${a.name}: ${[a.card.ruLang && `русский язык — ${a.card.ruLang}`, a.card.platforms.length && `платформы — ${a.card.platforms.join(", ")}`].filter(Boolean).join("; ") || "данные уточняются"}.`,
      `${b.name}: ${[b.card.ruLang && `русский язык — ${b.card.ruLang}`, b.card.platforms.length && `платформы — ${b.card.platforms.join(", ")}`].filter(Boolean).join("; ") || "данные уточняются"}.`,
    ];
    faq.push({ q: `Есть ли русский язык и на каких платформах работают ${a.name} и ${b.name}?`, a: lpParts.join(" ") });
  }

  if (a.verdict.notFor || b.verdict.notFor) {
    const nfParts = [
      a.verdict.notFor && `${a.name} не подойдёт: ${dot(plain(a.verdict.notFor))}`,
      b.verdict.notFor && `${b.name} не подойдёт: ${dot(plain(b.verdict.notFor))}`,
    ].filter(Boolean);
    faq.push({ q: `В каких случаях ${a.name} и ${b.name} не подойдут?`, a: nfParts.join(" ") });
  }

  return faq;
}

function Col({ t }: { t: Tool }) {
  return (
    <div className="rounded-xl border p-5">
      <Link href={`/tools/${t.slug}/`} className="flex items-center gap-3 hover:text-brand"><ToolMark t={t} size="sm" /><span className="text-lg font-semibold">{t.name}</span></Link>
      <p className="mt-3 text-sm text-muted-foreground">{t.short}</p>
      {t.verdict.forWhom && <p className="mt-4 text-sm"><span className="font-medium">Кому подходит:</span> {cap(t.verdict.forWhom)}</p>}
      {t.verdict.notFor && <p className="mt-2 text-sm"><span className="font-medium">Кому не подходит:</span> {cap(t.verdict.notFor)}</p>}
      {t.pros.length > 0 && <><p className="mt-4 text-sm font-medium">Плюсы</p><ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted-foreground">{t.pros.map((p) => <li key={p}>{plain(p)}</li>)}</ul></>}
      {t.cons.length > 0 && <><p className="mt-4 text-sm font-medium">Минусы</p><ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted-foreground">{t.cons.map((p) => <li key={p}>{plain(p)}</li>)}</ul></>}
      {t.tariffs && <><p className="mt-4 text-sm font-medium">Тарифы</p><div className="prose-site mt-1 overflow-x-auto text-xs">{md(t.tariffs)}</div></>}
      {t.href && <a href={t.href} target="_blank" rel={t.isRef ? "sponsored nofollow noopener" : "noopener"} className="mt-4 inline-flex items-center gap-1 text-sm text-brand hover:underline">{t.siteLabel || "Сайт"} <ArrowUpRight className="size-3.5" /></a>}
    </div>
  );
}

export default async function ComparePage({ params }: { params: Promise<{ pair: string }> }) {
  const { pair } = await params;
  const x = getComparePairs().find((v) => v.slug === pair);
  if (!x) notFound();
  const { a, b } = x;
  const p = `/tools/compare/${x.slug}/`;
  const rows: [string, (t: Tool) => React.ReactNode][] = [
    ["Цена", (t) => shortPrice(t) || "—"],
    ["Бесплатный план", (t) => t.card.free ?? "—"],
    ["Доступ из России", (t) => (t.card.russia ? <RussiaBadge status={t.card.russia} /> : "—")],
    ["Русский язык", (t) => t.card.ruLang ?? "—"],
    ["Платформы", (t) => t.card.platforms.join(", ") || "—"],
    ["Сценарии", (t) => (t.verdict.forWhom ? cap(plain(t.verdict.forWhom)) : t.subcategory || "—")],
    ["Итог", (t) => (t.verdict.summary ? cap(plain(t.verdict.summary)) : "—")],
  ];
  const answer = [
    `${a.name} и ${b.name} — ${a.subcategory === b.subcategory ? `сервисы одной категории «${a.subcategory}»` : "соседние по задачам сервисы"}.`,
    a.verdict.forWhom && `${a.name} — ${a.verdict.forWhom.replace(/^.(?=[а-яёa-z])/, (c) => c.toLowerCase())}`,
    b.verdict.forWhom && `${b.name} — ${b.verdict.forWhom.replace(/^.(?=[а-яёa-z])/, (c) => c.toLowerCase())}`,
    a.card.russia && b.card.russia && a.card.russia !== b.card.russia && `Из России ${a.name} ${RUSSIA_SHORT[a.card.russia]}, а ${b.name} ${RUSSIA_SHORT[b.card.russia]}.`,
  ].filter(Boolean).join(" ");
  const verdictA = buildVerdictPoints(a, b);
  const verdictB = buildVerdictPoints(b, a);
  const faq = buildCompareFaq(a, b);
  return (
    <>
      <JsonLd
        data={graph(
          breadcrumbs([{ name: "Главная", path: "/" }, { name: "Инструменты", path: "/tools/" }, { name: `${a.name} или ${b.name}`, path: p }]),
          faq.length ? faqSchema(faq) : null,
        )}
      />
      <Section className="pt-12">
        <Container>
          <nav className="mb-6 text-center text-sm text-muted-foreground"><Link href="/" className="hover:text-foreground">Главная</Link> / <Link href="/tools/" className="hover:text-foreground">Инструменты</Link></nav>
          <h1 className="mx-auto max-w-3xl text-balance text-center text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{a.name} или {b.name}: что выбрать</h1>
          <p className="mx-auto mt-4 max-w-2xl text-center text-lg leading-relaxed text-muted-foreground">{answer}</p>

          <h2 className="mt-10 text-xl font-semibold">Главные отличия {a.name} и {b.name}</h2>
          <div className="mt-4 overflow-x-auto rounded-xl border">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-card"><tr><th className="p-3 font-medium text-muted-foreground">Критерий</th><th className="p-3 font-semibold">{a.name}</th><th className="p-3 font-semibold">{b.name}</th></tr></thead>
              <tbody className="divide-y">{rows.map(([label, f]) => <tr key={label}><th scope="row" className="p-3 text-left align-top font-medium text-muted-foreground">{label}</th><td className="p-3 align-top">{f(a)}</td><td className="p-3 align-top">{f(b)}</td></tr>)}</tbody>
            </table>
          </div>

          {(verdictA.length > 0 || verdictB.length > 0) && (
            <div className="mt-10">
              <h2 className="text-xl font-semibold">Кому что подходит</h2>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {[{ tool: a, points: verdictA }, { tool: b, points: verdictB }].map(({ tool, points }) => (
                  <div key={tool.slug} className="rounded-xl border bg-card p-5">
                    <h3 className="font-semibold">Выбирайте {tool.name}, если</h3>
                    {points.length > 0 && (
                      <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
                        {points.map((pt) => <li key={pt}>{pt}</li>)}
                      </ul>
                    )}
                    {tool.verdict.notFor && (
                      <p className="mt-3 border-t pt-3 text-xs text-muted-foreground">
                        <span className="font-medium text-foreground">Не подойдёт:</span> {cap(plain(tool.verdict.notFor))}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <h2 className="mt-10 text-xl font-semibold">Подробное сравнение</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2"><Col t={a} /><Col t={b} /></div>

          {faq.length > 0 && (
            <div className="mt-12">
              <h2 className="text-xl font-semibold">Частые вопросы о выборе между {a.name} и {b.name}</h2>
              <div className="mt-4 divide-y border-y">
                {faq.map((f) => (
                  <details key={f.q} className="group py-4">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">{f.q}<span className="text-muted-foreground transition-transform group-open:rotate-45">+</span></summary>
                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
                  </details>
                ))}
              </div>
            </div>
          )}

          <p className="mt-8 text-center text-sm text-muted-foreground">Подробно — на страницах <Link href={`/tools/${a.slug}/`} className="text-brand hover:underline">{a.name}</Link> и <Link href={`/tools/${b.slug}/`} className="text-brand hover:underline">{b.name}</Link>.</p>
          <p className="mt-4 text-center text-sm"><a href={startupPublicationPath} className="text-brand underline underline-offset-4">Заказать сравнение своего продукта за {startupPublication.article.price}</a></p>
        </Container>
      </Section>
      <Cta offer={offerForCategory(a.category)} />
    </>
  );
}
