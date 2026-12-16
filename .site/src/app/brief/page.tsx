import type { Metadata } from "next";
import { site } from "@/lib/site";
import { Container, Section } from "@/components/container";
import { JsonLd } from "@/components/json-ld";
import { BriefWizard } from "@/components/brief-wizard";
import { faqSchema, graph } from "@/lib/schema";
import { offers } from "@/lib/offers";

export const metadata: Metadata = {
  title: "Бриф на разработку сайта: план и смета за день",
  description: "Заполните бриф на сайт за 2 минуты: тип сайта, задачи, сроки и бюджет. Пришлю план структуры и смету в Telegram, а в личном кабинете будет вся переписка.",
  alternates: { canonical: "/brief/" },
};

const steps = [
  { title: "Заполните бриф", text: "Четыре коротких шага: какой сайт нужен, что он должен уметь, сроки и бюджет, ник в Telegram. Это займёт около двух минут." },
  { title: "Активируйте кабинет", text: "Откройте бота @nikalimpbot по кнопке после брифа. Бот создаст личный кабинет на ваш Telegram, пароль не нужен." },
  { title: "Получите план и смету", text: "В течение рабочего дня пришлю структуру сайта, состав работ, сроки и цену. Ответ придёт в Telegram и в уведомления кабинета." },
  { title: "Решите, работаем ли", text: "Смета ни к чему не обязывает. Если всё подходит, согласуем договор и начнём с прототипа главной страницы." },
];

const faq = [
  { q: "Зачем нужен Telegram?", a: "Через Telegram я отвечаю на бриф и открываю вам личный кабинет. В кабинете хранятся план, смета, бесплатный аудит сайта и все наши сообщения. Почту можно оставить дополнительно." },
  { q: "Сколько стоит сайт?", a: `Новый сайт под ключ стоит ${offers.website.price}. Бандл «Новый сайт + рост на год» (сайт, год администрирования, контент-завод, коллекции и консультация) — ${offers.bundle.price} вместо ${offers.bundle.oldPrice}. Магазин и веб-сервис считаю по брифу. Точная сумма будет в смете.` },
  { q: "Что, если я не знаю, какой сайт нужен?", a: "Выберите самый близкий вариант и опишите задачу своими словами. На созвоне уточню детали и предложу формат, который приведёт клиентов дешевле всего." },
  { q: "Что будет с моими данными?", a: "Данные из брифа видят только я и вы в личном кабинете. Я не передаю их третьим лицам и не делаю рассылок." },
];

export default function BriefPage() {
  return (
    <>
      <JsonLd data={graph(
        { "@type": "WebPage", name: "Бриф на разработку сайта", url: `${site.url}/brief/`, inLanguage: "ru-RU", author: { "@type": "Person", name: site.person } },
        faqSchema(faq),
      )} />
      <Section className="pt-12">
        <Container className="max-w-3xl">
          <h1 className="text-balance text-center text-3xl font-semibold tracking-tight sm:text-4xl">Бриф на разработку сайта</h1>
          <p className="mx-auto mt-4 max-w-2xl text-center text-lg text-muted-foreground">
            Расскажите о будущем сайте за 2 минуты. Я пришлю план структуры и смету в Telegram, а личный кабинет откроется на ваш ник.
          </p>
          <BriefWizard className="mt-10" />
        </Container>
      </Section>
      <Section className="border-t bg-card">
        <Container className="max-w-3xl">
          <h2 className="text-2xl font-semibold tracking-tight">Что будет после брифа</h2>
          <ol className="mt-6 space-y-4">
            {steps.map((s, i) => (
              <li key={s.title} className="flex gap-3">
                <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-bg text-sm font-semibold text-brand">{i + 1}</span>
                <span>
                  <span className="block font-medium">{s.title}</span>
                  <span className="mt-1 block text-muted-foreground">{s.text}</span>
                </span>
              </li>
            ))}
          </ol>
          <h2 className="mt-14 text-2xl font-semibold tracking-tight">Частые вопросы</h2>
          <div className="mt-4 divide-y rounded-xl border bg-background">
            {faq.map((f) => (
              <details key={f.q} className="group px-5 py-4">
                <summary className="cursor-pointer font-medium">{f.q}</summary>
                <p className="mt-2 text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
        </Container>
      </Section>
    </>
  );
}
