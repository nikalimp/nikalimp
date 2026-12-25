import type { Metadata } from "next";
import { BLOGGER_TOPICS, getBloggers, lastChecked } from "@/lib/bloggers";
import { site } from "@/lib/site";
import { metaDesc, metaTitle } from "@/lib/utils";
import { Container, Section } from "@/components/container";
import { Cta } from "@/components/cta";
import { JsonLd } from "@/components/json-ld";
import { BloggersCatalog } from "@/components/bloggers-catalog";
import { breadcrumbs, faqSchema, graph } from "@/lib/schema";

export const metadata: Metadata = {
  title: metaTitle("Блогеры и каналы для IT-компаний и предпринимателей"),
  description: metaDesc("Справочник блогеров и Telegram-каналов про ИИ, IT, стартапы и продажи: тема, язык, размер аудитории с датой проверки и ссылкой на источник."),
  alternates: { canonical: "/bloggers/" },
};

const faq = [
  {
    q: "Откуда берутся цифры об аудитории?",
    a: "Мы берём размер аудитории с публичной страницы площадки и указываем дату проверки и ссылку на эту страницу. Цифра быстро устаревает, поэтому ориентируйтесь на дату рядом с ней.",
  },
  {
    q: "Почему в справочнике нет цен на рекламу?",
    a: "Условия размещения устанавливает автор канала. Мы не знаем актуальных расценок и ничего не оцениваем. Узнайте условия у автора или его менеджера.",
  },
  {
    q: "Как исправить или удалить карточку?",
    a: "Напишите на contact@nikalimp.ru или в Telegram @nikitaaalimpiev с адресом карточки и просьбой. Мы ответим в течение трёх рабочих дней и исправим данные или уберём карточку.",
  },
  {
    q: "Как предложить блогера для справочника?",
    a: "Пришлите ссылку на канал или страницу. В карточку попадают только открытые данные с проверяемым источником. Личные контакты и фотографии мы не добавляем.",
  },
];

export default function BloggersPage() {
  const items = getBloggers();
  const checked = lastChecked();
  const cards = items.map((b) => ({
    slug: b.slug,
    name: b.name,
    short: b.short,
    topics: b.topics,
    language: b.language,
    platform: b.platforms[0].name,
    audience: b.platforms[0].audience,
    checked: b.platforms[0].checked,
  }));
  const mail = `mailto:${site.email}?subject=${encodeURIComponent("Справочник блогеров: исправить или удалить карточку")}`;

  return (
    <>
      <JsonLd
        data={graph(
          {
            "@type": "CollectionPage",
            name: "Блогеры и каналы",
            description: metadata.description,
            url: `${site.url}/bloggers/`,
            inLanguage: "ru-RU",
          },
          {
            "@type": "ItemList",
            name: "Справочник блогеров и каналов",
            url: `${site.url}/bloggers/`,
            numberOfItems: items.length,
            itemListElement: items.map((b, i) => ({ "@type": "ListItem", position: i + 1, name: b.name, url: `${site.url}/bloggers/${b.slug}/` })),
          },
          faqSchema(faq),
          breadcrumbs([{ name: "Главная", path: "/" }, { name: "Библиотеки", path: "/libraries/" }, { name: "Блогеры и каналы", path: "/bloggers/" }]),
        )}
      />
      <Section className="pt-12">
        <Container>
          <h1 className="mx-auto max-w-3xl text-balance text-center text-3xl font-semibold tracking-tight sm:text-4xl">
            Блогеры и каналы для IT-компаний и предпринимателей
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-center text-lg text-muted-foreground">
            {items.length} русскоязычных каналов про ИИ, разработку, стартапы, бизнес и продажи. У каждого — тема, язык, площадка со ссылкой и размер аудитории с датой проверки{checked ? ` (последняя проверка — ${checked.split("-").reverse().join(".")})` : ""}.
          </p>

          <BloggersCatalog items={cards} topics={BLOGGER_TOPICS} />

          <div className="mx-auto mt-16 max-w-3xl space-y-6">
            <h2 className="text-2xl font-semibold tracking-tight">Как мы собираем справочник</h2>
            <div className="prose-site">
              <ul>
                <li>Берём только открытые данные: публичную страницу канала, его описание и счётчик подписчиков.</li>
                <li>Не публикуем личные телефоны, личную почту, чужие фотографии, цены и договорённости.</li>
                <li>Слова автора о себе подаём как его слова. Мы их не проверяем.</li>
                <li>Карточка с коротким текстом закрыта от индексации и остаётся доступной по ссылке из этого списка.</li>
              </ul>
              <p>
                Справочник не рейтинг и не реклама. Мы не получаем плату за место в списке. Состав пилота утверждает владелец сайта.
              </p>
            </div>
          </div>

          <div className="mx-auto mt-14 max-w-3xl rounded-xl border bg-card p-5" id="correction">
            <h2 className="text-xl font-semibold tracking-tight">Исправить или удалить карточку</h2>
            <p className="mt-2 text-muted-foreground">
              Вы автор канала или представляете его? Напишите нам, и мы исправим данные или уберём карточку. Ответим в течение трёх рабочих дней.
            </p>
            <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm font-medium">
              <a href={mail} className="text-brand hover:underline">{site.email}</a>
              <a href={site.telegram} target="_blank" rel="noopener" className="text-brand hover:underline">Telegram @nikitaaalimpiev</a>
            </p>
          </div>

          <div className="mx-auto mt-14 max-w-3xl">
            <h2 className="text-2xl font-semibold tracking-tight">Частые вопросы</h2>
            <div className="mt-4 divide-y rounded-xl border">
              {faq.map((f) => (
                <details key={f.q} className="group px-5 py-4">
                  <summary className="cursor-pointer font-medium">{f.q}</summary>
                  <p className="mt-2 text-muted-foreground">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </Container>
      </Section>
      <Cta offer="seo" />
    </>
  );
}
