import type { Metadata } from "next";
import { getBloggers, lastChecked } from "@/lib/bloggers";
import { site } from "@/lib/site";
import { metaDesc, metaTitle } from "@/lib/utils";
import { Container, Section } from "@/components/container";
import { Cta } from "@/components/cta";
import { JsonLd } from "@/components/json-ld";
import { BloggersCatalog } from "@/components/bloggers-catalog";
import { breadcrumbs, faqSchema, graph } from "@/lib/schema";

export const metadata: Metadata = {
  title: metaTitle("UGC-авторы и каналы для рекламы: справочник"),
  description: metaDesc("Справочник авторов, которые снимают UGC для брендов, и Telegram-каналов для рекламы: ниши, площадки, аудитория с датой проверки и ссылкой на источник."),
  alternates: { canonical: "/bloggers/" },
};

const faq = [
  {
    q: "Кого мы добавляем в раздел «UGC-авторы»?",
    a: "Только тех, кто сам открыто предлагает снимать UGC или рекламные ролики для брендов: в профиле, на своём сайте или в портфолио. Для каждой карточки мы храним ссылку на это предложение и дату проверки. Нет ссылки — нет карточки.",
  },
  {
    q: "Откуда берутся цифры об аудитории, ценах и брендах?",
    a: "Мы указываем их только если автор или площадка опубликовали их сами. Рядом стоят ссылка на источник и дата проверки. Цифры устаревают, поэтому смотрите на дату. Если автор не называл цену, мы её не пишем.",
  },
  {
    q: "Значит ли карточка, что автор работает с вашей студией?",
    a: "Нет. Карточка собрана из открытых источников, договорённостей со студией у авторов нет. Чтобы заказать съёмку или рекламу, пишите самому автору по ссылке из карточки.",
  },
  {
    q: "Как исправить или удалить карточку?",
    a: "Напишите на contact@nikalimp.ru или в Telegram @nikitaaalimpiev с адресом карточки. Мы ответим в течение трёх рабочих дней и исправим данные или уберём карточку.",
  },
  {
    q: "Как предложить автора или канал?",
    a: "Пришлите ссылку на страницу, где автор предлагает съёмку для брендов. Мы добавляем только взрослых авторов и только открытые данные. Телефоны, почту и фотографии не публикуем.",
  },
];

export default function BloggersPage() {
  const items = getBloggers();
  const ugc = items.filter((b) => b.kind === "ugc").length;
  const channels = items.length - ugc;
  const checked = lastChecked();
  const cards = items.map((b) => ({
    slug: b.slug,
    kind: b.kind,
    name: b.name,
    short: b.short,
    topics: b.topics,
    language: b.language,
    city: b.city,
    platform: b.platforms[0].name,
    audience: b.platforms[0].audience,
    checked: b.platforms[0].audience ? b.platforms[0].checked : "",
  }));
  const mail = `mailto:${site.email}?subject=${encodeURIComponent("Справочник авторов: исправить или удалить карточку")}`;

  return (
    <>
      <JsonLd
        data={graph(
          {
            "@type": "CollectionPage",
            name: "UGC-авторы и каналы для рекламы",
            description: metadata.description,
            url: `${site.url}/bloggers/`,
            inLanguage: "ru-RU",
          },
          {
            "@type": "ItemList",
            name: "Справочник UGC-авторов и каналов для рекламы",
            url: `${site.url}/bloggers/`,
            numberOfItems: items.length,
            itemListElement: items.map((b, i) => ({ "@type": "ListItem", position: i + 1, name: b.name, url: `${site.url}/bloggers/${b.slug}/` })),
          },
          faqSchema(faq),
          breadcrumbs([{ name: "Главная", path: "/" }, { name: "Библиотеки", path: "/libraries/" }, { name: "UGC-авторы и каналы", path: "/bloggers/" }]),
        )}
      />
      <Section className="pt-12">
        <Container>
          <h1 className="mx-auto max-w-3xl text-balance text-center text-3xl font-semibold tracking-tight sm:text-4xl">
            UGC-авторы и каналы для рекламы
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-center text-lg text-muted-foreground">
            {ugc} русскоязычных авторов, которые сами предлагают снимать UGC для брендов, и {channels} Telegram-каналов про ИИ, IT, стартапы и продажи. У каждого — ниши, площадки со ссылками и ссылка на источник{checked ? `. Последняя проверка — ${checked.split("-").reverse().join(".")}` : ""}.
          </p>

          <BloggersCatalog items={cards} />

          <div className="mx-auto mt-16 max-w-3xl space-y-6">
            <h2 className="text-2xl font-semibold tracking-tight">Как мы отбираем и проверяем</h2>
            <div className="prose-site">
              <ul>
                <li>В «UGC-авторах» только те, кто сам открыто предлагает съёмку для брендов. Ссылку на это предложение и дату проверки храним в карточке.</li>
                <li>Берём только открытые страницы. Не входим в чужие аккаунты и не обходим защиту площадок.</li>
                <li>Добавляем только взрослых авторов. Если возраст вызывает сомнения, пропускаем.</li>
                <li>Ставим ссылку на профиль автора. Телефоны и почту не публикуем, фото и видео не копируем.</li>
                <li>Цену, охват и бренды указываем, только если автор опубликовал их сам, с источником и датой.</li>
              </ul>
              <p>
                Справочник не рейтинг и не реклама. Мы не получаем плату за место в списке и не утверждаем, что автор работает с нами. Instagram принадлежит компании Meta, которая признана в России экстремистской и запрещена, поэтому на аккаунты в нём мы ссылок не ставим.
              </p>
            </div>
          </div>

          <div className="mx-auto mt-14 max-w-3xl rounded-xl border bg-card p-5" id="correction">
            <h2 className="text-xl font-semibold tracking-tight">Исправить или удалить карточку</h2>
            <p className="mt-2 text-muted-foreground">
              Вы автор или представляете его? Напишите нам, и мы исправим данные или уберём карточку. Ответим в течение трёх рабочих дней.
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
