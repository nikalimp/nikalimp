// Ссылки на коллекции сайта (примеры сайтов, дизайн-системы, UI-библиотеки, стили, шрифты) с карточек инструментов и терминов.
// Search Console 9.11: у /sites/, /ui-libraries/, /design-systems/ и /design-styles/ 0 показов — на них не вели ссылки из проиндексированных разделов.
import { getDsItems } from "./design-systems";

export type CollectionLink = { href: string; title: string; text: string };

const sites: CollectionLink = { href: "/sites/", title: "Примеры сайтов", text: "коллекция красивых сайтов по нишам" };
const systems: CollectionLink = { href: "/design-systems/", title: "Дизайн-системы", text: "shadcn/ui, MUI, Gravity UI и другие" };
const libraries: CollectionLink = { href: "/ui-libraries/", title: "UI-библиотеки", text: "блоки, компоненты и анимации для сайтов" };
const styles: CollectionLink = { href: "/art-direction/", title: "Художественные направления", text: "стили искусства и дизайна с примерами" };
const fonts: CollectionLink = { href: "/fonts/", title: "Шрифты с кириллицей", text: "бесплатный каталог с превью" };
const agents: CollectionLink = { href: "/agents/", title: "ИИ-агенты NikAlimp", text: "14 ролей от брифа до заявок" };
const plugins: CollectionLink = { href: "/plugins/", title: "Плагины и MCP", text: "инструкции по установке для ИИ-агентов" };
const recommendations: CollectionLink = { href: "/recommendations/", title: "Рекомендации", text: "лайфхаки и пошаговые инструкции по SEO, GEO и сайтам" };
const businessClubs: CollectionLink = { href: "/business-clubs/", title: "Бизнес-клубы России и СНГ", text: "каталог деловых сообществ с условиями входа и форматами" };
const platforms: CollectionLink = { href: "/platforms/", title: "Внешние площадки и соцсети", text: "база площадок для SEO, GEO и дистрибуции контента" };
const events: CollectionLink = { href: "/events/", title: "Календарь IT и маркетинг-мероприятий", text: "конференции, форумы и хакатоны России и СНГ по месяцам" };
const bloggers: CollectionLink = { href: "/bloggers/", title: "UGC-авторы и каналы", text: "проверенные авторы и Telegram-каналы для рекламы" };
const startups: CollectionLink = { href: "/startups/", title: "База стартапов России", text: "российские продукты с фильтрами по нишам и статусам" };
const partners: CollectionLink = { href: "/partners/catalog/", title: "Каталог партнёров", text: "проверенные специалисты и команды по смежным задачам" };

const bySubcategory: Record<string, CollectionLink[]> = {
  "Конструкторы сайтов": [sites, styles, recommendations],
  "WordPress-конструкторы и темы": [sites, styles, recommendations],
  "UI-библиотеки и компоненты": [libraries, systems],
  "Фреймворки и библиотеки": [systems, libraries, plugins],
  "Дизайн и прототипирование интерфейсов": [systems, styles, libraries],
  "Насмотренность и референсы": [sites, styles],
  "Анимация и моушн-дизайн": [libraries, styles],
  "Цвет и контраст": [styles, systems],
  "Иконки": [libraries, systems],
  "Плагины Figma": [systems, libraries, plugins],
  "Шрифты и типографика": [fonts, styles],
  "SEO-сервисы Рунета": [recommendations, platforms, events],
  "Комплексные SEO-платформы": [recommendations, platforms, plugins],
  "Технический SEO и краулеры": [recommendations, plugins],
  "Мониторинг видимости в AI (AI visibility)": [recommendations, platforms, plugins],
  "AI-агенты и фреймворки": [agents, plugins, startups],
  "AI-кодинг и вайб-кодинг": [plugins, agents, libraries],
  "AI для изображений": [styles, platforms],
  "Веб-аналитика": [recommendations, plugins],
  "CRM": [businessClubs, partners, startups],
  "Контекстная и таргетированная реклама": [platforms, bloggers, events],
  "Email-маркетинг и рассылки": [platforms, recommendations],
  "Проверка и редактура текста": [platforms, recommendations],
  "Хостинг и деплой": [recommendations, plugins],
  "Таск-трекеры и управление проектами": [businessClubs, startups, agents],
  "Счета, договоры и бухгалтерия": [businessClubs, partners],
  "Биржи фриланса (международные)": [partners, businessClubs],
};

const byCategory: Record<string, CollectionLink[]> = {
  "UI/UX дизайн": [systems, styles, libraries, fonts],
  "Графический дизайн и бренд": [styles, fonts, sites],
  "No-code и CMS": [sites, styles, recommendations],
  "AI и LLM": [agents, plugins, startups, events],
  "Веб-разработка": [plugins, libraries, systems, agents],
  "SEO": [recommendations, platforms, plugins, events],
  "GEO и AI-поиск": [recommendations, platforms, plugins, agents],
  "Маркетинг и аналитика": [recommendations, platforms, bloggers, events],
  "Контент и копирайтинг": [platforms, bloggers, recommendations],
  "Telegram и соцсети": [platforms, bloggers, events],
  "Product": [startups, events, businessClubs],
  "Фриланс и бизнес": [businessClubs, partners, startups, events],
  "Хостинг, домены, инфраструктура": [recommendations, plugins],
};

/** Для карточки инструмента: своя страница в коллекции (если есть) + подборки по подкатегории */
export function toolCollections(slug: string, subcategory: string): CollectionLink[] {
  const own: CollectionLink[] = [];
  for (const x of getDsItems().filter((d) => d.tool === slug)) {
    own.push(x.kind === "library"
      ? { href: `/ui-libraries/${x.slug}/`, title: `${x.name} в каталоге UI-библиотек`, text: "что внутри, цена и с чем сочетается" }
      : { href: `/design-systems/${x.slug}/`, title: `${x.name} в каталоге дизайн-систем`, text: "компоненты и библиотеки к ней" });
  }
  const list = [...own, ...(bySubcategory[subcategory] ?? [])];
  return list.filter((x, i) => list.findIndex((y) => y.href === x.href) === i).slice(0, 3);
}

/** Для термина глоссария: подборки по категории */
export const termCollections = (category: string): CollectionLink[] => byCategory[category] ?? [];
