import type { Metadata } from "next";
import { metaTitle } from "@/lib/utils";
import { ArrowRight } from "lucide-react";
import { audit } from "@/lib/services";
import { cabinetProducts, products } from "@/lib/products";
import { getRecommendations } from "@/lib/recommendations";
import { site } from "@/lib/site";
import { Container, Section } from "@/components/container";
import { Cta } from "@/components/cta";
import { JsonLd } from "@/components/json-ld";
import { breadcrumbs, faqSchema, graph } from "@/lib/schema";

export const metadata: Metadata = {
  title: metaTitle("Продукты: GEO-аудит, семантика, инструменты и генераторы"),
  description: "GEO-аудит видимости в нейросетях и бесплатные инструменты: сбор семантики, генераторы политики конфиденциальности, договора, UTM-меток и QR-кода.",
  alternates: { canonical: "/products/" },
};

const productsFaq = [
  { q: "Инструменты правда бесплатные?", a: "Да. Генераторы и семантика работают прямо в браузере без регистрации, а единый аудит сайта (Техника + SEO + GEO) доступен бесплатно в личном кабинете после входа через Telegram или по почте." },
  { q: "Куда уходят мои данные?", a: "Генераторы считают всё в вашем браузере, реквизиты и запросы никуда не уходят. Аудиты получают только адрес сайта, который вы проверяете." },
  { q: "Чем GEO-аудит отличается от бесплатных инструментов?", a: "Инструмент решает одну задачу за минуту. GEO-аудит — работа на 3⁠–⁠5 рабочих дней: замер в 5 нейросетях по 20+ запросам, конкуренты, источники и план на 90 дней." },
  { q: "Можно предложить новый инструмент?", a: "Да, напишите в Telegram, какую рутину хочется автоматизировать. Если задача частая, сделаю генератор и добавлю его сюда." },
];

const groups = [
  { id: "audit", title: "Аудиты сайта", text: "Проверка за минуту: что мешает сайту в поиске и как его видят роботы." },
  { id: "marketing", title: "Семантика и маркетинг", text: "Запросы для структуры сайта, ссылки с метками для рекламы и QR-коды для офлайна." },
  { id: "docs", title: "Документы для сайта", text: "Политика конфиденциальности по 152-ФЗ и договор с актом — по шаблону, который можно отдать юристу." },
  { id: "guides", title: "Рекомендации и лайфхаки", text: "Короткие пошаговые инструкции с готовыми промптами для быстрого роста сайта в поиске и нейросетях." },
] as const;

export default function Products() {
  const [main, ...free] = products;
  const MainIcon = main.icon;
  const recommendationsCount = getRecommendations().length;
  return (
    <>
      <JsonLd
        data={graph(
          { "@type": "ItemList", name: "Продукты NikAlimp", itemListElement: products.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.title, url: `${site.url}${p.href}` })) },
          breadcrumbs([{ name: "Главная", path: "/" }, { name: "Продукты", path: "/products/" }]),
          faqSchema(productsFaq),
        )}
      />
      <Section className="pt-12">
        <Container>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl text-center mx-auto max-w-3xl text-balance">Продукты</h1>
          <p className="mt-3 max-w-2xl text-lg text-muted-foreground text-center mx-auto">Готовые решения, которые можно взять без долгого проекта: аудит видимости в нейросетях и бесплатные инструменты для тех, кто делает и продвигает сайты.</p>

          <a href={main.href} className="card border-beam reveal group mt-10 flex flex-col gap-4 rounded-xl border border-brand/40 bg-brand-bg p-6 sm:flex-row sm:items-center">
            <span className="card-icon hidden size-10 shrink-0 items-center justify-center rounded-lg bg-background text-brand sm:inline-flex"><MainIcon className="size-5" /></span>
            <div className="flex-1">
              <p className="text-xl font-semibold">{main.title}</p>
              <p className="mt-1 text-muted-foreground">{main.about}</p>
            </div>
            <div className="sm:text-right">
              <p className="text-lg font-semibold">Бесплатно в кабинете</p>
              <p className="text-sm text-muted-foreground">полный аудит {audit.price} · {audit.days}</p>
            </div>
            <ArrowRight className="hidden size-5 text-brand sm:block" />
          </a>

          <section id="cabinet" className="mt-12 scroll-mt-20">
            <h2 className="text-xl font-semibold tracking-tight">Личный кабинет</h2>
            <p className="mt-1 mb-4 text-muted-foreground">Все данные о сайте в одном месте. Регистрация занимает минуту: код приходит в Telegram или на почту.</p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {cabinetProducts.map((p) => {
                const Icon = p.icon;
                return (
                  <a key={p.href} href={p.href} className="card flex items-start gap-3 rounded-xl border p-5 hover:bg-accent">
                    <span className="card-icon inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-bg text-brand"><Icon className="size-4.5" aria-hidden="true" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-semibold">{p.title}</span>
                        <span className="rounded-full border px-2 py-0.5 text-[11px] font-medium text-muted-foreground">{p.free ? "Бесплатно" : "Для клиентов"}</span>
                      </span>
                      <span className="mt-1 block text-sm text-muted-foreground">{p.about}</span>
                    </span>
                  </a>
                );
              })}
            </div>
          </section>

          {groups.map((g) => (
            <section key={g.id} className="mt-12">
              <h2 className="text-xl font-semibold tracking-tight">{g.title}</h2>
              <p className="mt-1 mb-4 text-muted-foreground">{g.text}</p>
              <div className="grid gap-4 sm:grid-cols-2">
                {free.filter((p) => p.group === g.id).map((p) => {
                  const Icon = p.icon;
                  return (
                    <a key={p.href} href={p.href} className="card group flex items-start gap-4 rounded-xl border p-6 hover:bg-accent">
                      <span className="card-icon inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-bg text-brand"><Icon className="size-5" /></span>
                      <div className="flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold">{p.title}</p>
                          {p.group === "audit" && (
                            <span className="rounded-full border border-brand/30 bg-brand-bg px-2 py-0.5 text-[11px] font-medium text-brand">
                              В личном кабинете
                            </span>
                          )}
                          {p.group === "guides" && recommendationsCount > 0 && (
                            <span className="rounded-full border border-brand/30 bg-brand-bg px-2 py-0.5 font-mono text-[11px] font-medium text-brand">
                              {recommendationsCount} инструкций
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">{p.about}</p>
                      </div>
                      <ArrowRight className="mt-1 size-4 text-muted-foreground" />
                    </a>
                  );
                })}
              </div>
            </section>
          ))}

          <div className="mt-12 max-w-3xl">
            <h2 className="mb-3 text-xl font-semibold tracking-tight">Чем продукты отличаются от услуг</h2>
            <p className="text-muted-foreground">Продукт — это готовый результат с понятной ценой и сроком: открыли и пользуетесь или заказали аудит и через несколько дней получили отчёт. <a href="/services/" className="text-foreground underline underline-offset-4">Услуги</a> — это работа под ваш бизнес: продвижение, разработка сайта или сервиса. Обычно всё начинается с GEO-аудита: он показывает, какая услуга нужна на самом деле.</p>
          </div>
          <div className="mt-12 max-w-3xl">
            <h2 className="mb-3 text-xl font-semibold tracking-tight">Как устроены бесплатные инструменты</h2>
            <p className="text-muted-foreground">Генераторы и семантика работают прямо в браузере без регистрации: запросы из Вордстата, ссылки, реквизиты для договора и картинка для QR-кода никуда не отправляются. Единый аудит сайта (Техника + SEO + GEO) перенесён в <a href="https://cabinet.nikalimp.ru/" className="text-foreground underline underline-offset-4">личный кабинет</a>: там сохраняется история проверок, приоритетные правки и PDF-отчёт.</p>
          </div>
          <div className="mt-12 max-w-3xl">
            <h2 className="mb-4 text-xl font-semibold tracking-tight">Частые вопросы</h2>
            <div className="divide-y rounded-xl border">
              {productsFaq.map((f) => (
                <details key={f.q} className="group p-4">
                  <summary className="cursor-pointer list-none font-medium">{f.q}</summary>
                  <p className="mt-2 text-muted-foreground">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </Container>
      </Section>
      <Cta />
    </>
  );
}
