import type { Metadata } from "next";
import { CLUB_COUNTRIES, CLUB_SEGMENTS, getBusinessClubs } from "@/lib/business-clubs";
import { site } from "@/lib/site";
import { metaDesc, metaTitle } from "@/lib/utils";
import { Container, Section } from "@/components/container";
import { Cta } from "@/components/cta";
import { InlineAuditStrip } from "@/components/inline-audit-strip";
import { JsonLd } from "@/components/json-ld";
import { BusinessClubsCatalog } from "@/components/business-clubs-catalog";
import { faqSchema, graph } from "@/lib/schema";

export const metadata: Metadata = {
  title: metaTitle("Бизнес-клубы России и СНГ: каталог 30 сообществ"),
  description: metaDesc("Каталог бизнес-клубов России, Казахстана, Беларуси, Узбекистана, Армении и Кыргызстана: условия входа, порог по обороту, цены и форматы встреч."),
  alternates: { canonical: "/business-clubs/" },
};

const faq = [
  {
    q: "Как выбрать бизнес-клуб под масштаб своей компании?",
    a: "Ориентируйтесь на порог по годовому обороту. Начинающим и малому бизнесу подходят «Деловар», «Терра», «ПРО женщин» и локальные клубы без жесткого фильтра. Для компаний с выручкой от 50⁠–⁠100 млн рублей лучше работают «Атланты», «Эквиум», «Клуб 500», «Клуб Первых» и R2.",
  },
  {
    q: "Сколько стоит участие в бизнес-клубах России и СНГ?",
    a: "Некоммерческие сообщества («Терра», «ПРО женщин») работают бесплатно. Клубы для малого бизнеса («Деловар», региональные ассоциации) стоят от 45 000 рублей в год. Премиальные закрытые клубы с форум-группами обходятся в сотни тысяч рублей в год.",
  },
  {
    q: "Какие бизнес-клубы работают в странах СНГ?",
    a: "В Казахстане активны KIT, «Титаны», BizPride и «Эквиум», в Беларуси — «Про бизнес» и IBC, в Узбекистане — YARD Business Club, в Армении — международный клуб «Манташянц», в Кыргызстане — бизнес-ассоциация JIA.",
  },
  {
    q: "Можно ли добавить новый бизнес-клуб или обновить данные?",
    a: "Да, напишите в Telegram и пришлите ссылку на сайт клуба, условия вступления и города присутствия. Мы проверим информацию и добавим карточку в каталог.",
  },
];

export default function BusinessClubsPage() {
  const items = getBusinessClubs();
  const cards = items.map((c) => ({
    slug: c.slug,
    name: c.name,
    title: c.title,
    short: c.short,
    country: c.country,
    cities: c.cities,
    segment: c.segment,
    threshold: c.threshold,
    price: c.price,
    formats: c.formats,
  }));

  return (
    <>
      <JsonLd
        data={graph(
          {
            "@type": "CollectionPage",
            name: "Бизнес-клубы России и СНГ",
            description: metadata.description,
            url: `${site.url}/business-clubs/`,
            inLanguage: "ru-RU",
          },
          {
            "@type": "ItemList",
            name: "Каталог бизнес-клубов России и СНГ",
            url: `${site.url}/business-clubs/`,
            numberOfItems: items.length,
            itemListElement: items.map((c, i) => ({
              "@type": "ListItem",
              position: i + 1,
              name: c.title,
              url: `${site.url}/business-clubs/${c.slug}/`,
            })),
          },
          faqSchema(faq),
        )}
      />
      <Section className="pt-12">
        <Container>
          <h1 className="mx-auto max-w-3xl text-balance text-center text-3xl font-semibold tracking-tight sm:text-4xl">
            Бизнес-клубы России и СНГ
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-center text-lg text-muted-foreground">
            {items.length} проверенных деловых сообществ в России, Казахстане, Беларуси, Узбекистане, Армении и Кыргызстане. Сравните порог по обороту, форматы встреч, города и условия вступления.
          </p>

          <BusinessClubsCatalog items={cards} countries={CLUB_COUNTRIES} segments={CLUB_SEGMENTS} />

          <div className="mx-auto mt-14 max-w-3xl">
            <InlineAuditStrip
              eyebrow="Бесплатный SEO-аудит через личный кабинет"
              title="Проверьте сайт вашего бизнеса или клуба в личном кабинете"
              text="Введите адрес сайта — личный кабинет за минуту проверит индексацию, скорость, заголовки, разметку Schema.org и видимость для ChatGPT и Алисы AI, сохранит отчёт и список правок."
              buttonLabel="Проверить в ЛК"
            />
          </div>

          <div className="mx-auto mt-16 max-w-3xl space-y-6">
            <h2 className="text-2xl font-semibold tracking-tight">Как выбрать бизнес-клуб без лишних трат</h2>
            <div className="prose-site">
              <p>
                Рынок деловых сообществ в России и СНГ разделился на четыре понятных сегмента: премиальные закрытые клубы с форум-группами, региональные объединения, отраслевые сообщества и бесплатные сети наставничества. Перед оплатой годового взноса проверьте три параметра.
              </p>
              <ul>
                <li>
                  <strong>Совпадение по масштабу бизнеса.</strong> Если оборот вашей компании около 20 млн рублей, в клубе с порогом 200 млн вам будет рано, а в открытой тусовке новичков — скучно. Ищите среду, где средний оборот резидентов в 2⁠–⁠3 раза выше вашего.
                </li>
                <li>
                  <strong>Главный формат работы.</strong> За глубоким разбором управленческих решений идите в клубы с форум-группами («Атланты», «Эквиум», «Клуб Первых», «Реформа», R2). За быстрыми сделками и отраслевыми контактами — в профильные клубы вроде «Клуба Строителей» или AngelsDeck.
                </li>
                <li>
                  <strong>Гостевой визит до оплаты.</strong> Большинство клубов пускают кандидатов на пробный завтрак или открытую встречу. Одного визита достаточно, чтобы оценить уровень модерации и реальный состав участников.
                </li>
              </ul>
            </div>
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
