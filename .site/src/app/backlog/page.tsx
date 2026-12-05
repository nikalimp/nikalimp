import type { Metadata } from "next";
import { Container, Section } from "@/components/container";
import { IdeaForm } from "@/components/idea-form";
import { JsonLd } from "@/components/json-ld";
import { site } from "@/lib/site";

const title = "Бэклог NikAlimp";
const description = "Идеи для сайта и личного кабинета NikAlimp. Посмотрите, что мы рассматриваем для следующих выпусков, и предложите своё улучшение.";

export const metadata: Metadata = {
  title: "Бэклог сайта и личного кабинета NikAlimp",
  description,
  alternates: { canonical: "/backlog/" },
  openGraph: { title, description, url: "/backlog/" },
};

const ideas = [
  {
    title: "Заполнить карточку проекта по адресу сайта",
    detail: "Подставить название и описание из открытых страниц. Для подсказок Gemini нужно подтвердить доступ к бесплатной модели с сервера. Пользователь проверит данные перед сохранением проекта.",
  },
  {
    title: "Подбирать коллекции по категории бизнеса",
    detail: "Подобрать примеры по категории проекта и показать, какие решения подходят бизнесу. Коллекция — это группа страниц, собранных по общему шаблону.",
  },
];

export default function BacklogPage() {
  return (
    <Section className="pt-12 sm:pt-16">
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebPage", url: `${site.url}/backlog/`, name: title, description, inLanguage: "ru-RU" }} />
      <Container className="max-w-3xl">
        <h1 className="text-balance text-4xl font-semibold tracking-tight sm:text-5xl">Бэклог</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Здесь собраны идеи для сайта и личного кабинета. Мы уточняем задачи и проверяем, какие ресурсы нужны для выпуска.
        </p>
        <p className="mt-3">
          <a href="/updates/" className="text-brand underline underline-offset-4">Посмотреть, что уже вышло</a>
        </p>
        <section className="mt-10" aria-labelledby="backlog-ideas">
          <h2 id="backlog-ideas" className="text-2xl font-semibold tracking-tight">На рассмотрении</h2>
          <ul className="mt-4 divide-y border-y">
            {ideas.map(({ title, detail }) => (
              <li key={title} className="py-4">
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-1 leading-relaxed text-muted-foreground">{detail}</p>
              </li>
            ))}
          </ul>
        </section>
        <section id="idea" className="mt-10 scroll-mt-24 rounded-2xl border bg-card p-5 sm:p-7" aria-labelledby="idea-title">
          <h2 id="idea-title" className="text-2xl font-semibold tracking-tight">Предложить идею</h2>
          <p className="mt-2 text-muted-foreground">Расскажите, что хотите улучшить и в какой ситуации это вам поможет. Прочитаем идею и решим, добавить ли её в бэклог.</p>
          <IdeaForm />
        </section>
      </Container>
    </Section>
  );
}
