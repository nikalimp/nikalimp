import { site } from "./site";
import { audit, services } from "./services";
import { getPosts } from "./posts";
import { getTerms } from "./glossary";
import { getTools } from "./tools";
import { getStartupBase, getStartupsWithPages } from "./startups";
import { getGalleryBase, getGallerySites } from "./sites";
import { getArtDirections } from "./art-direction";
import { getAgents } from "./agents";
import { getPlugins } from "./plugins";
import { getRecommendations } from "./recommendations";
import { getBusinessClubs } from "./business-clubs";
import { getBloggers } from "./bloggers";
import { getPartners, partnerPath } from "./partner-catalog";
import { getPlatforms } from "./platforms";
import { EVENT_SLICES, getEvents } from "./events";
import { getSystems, getUiLibraries } from "./design-systems";
import { getFonts } from "./fonts";
import { processAnswer } from "./process";
import { methodAnswer, methodPath, methodTitle } from "./method";
import type { SearchDoc } from "./search";

// Индекс встроенного поиска: собирается при сборке в /search-index.json,
// браузер скачивает его при первом открытии поиска. Источники — те же, что у llms.txt.

const BODY_MAX = 700; // хватает, чтобы находить по тексту, и индекс остаётся лёгким

// Markdown → простой текст: без разметки, ссылок [[…]] и неразрывных пробелов типографа
function plain(md: string) {
  return md
    .replace(/ /g, " ").replace(/⁠/g, "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*]\([^)]*\)/g, " ")
    .replace(/\[\[([^\]|]+)\|([^\]]+)]]/g, "$2")
    .replace(/\[\[([^\]]+)]]/g, "$1")
    .replace(/\[([^\]]+)]\([^)]*\)/g, "$1")
    .replace(/^#+\s*/gm, "")
    .replace(/[*_`>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
const cut = (s: string, max = BODY_MAX) => (s.length > max ? s.slice(0, s.lastIndexOf(" ", max)) : s);

const pages: SearchDoc[] = [
  { t: "Услуги", u: "/services/", s: "Страницы", d: "GEO-продвижение в нейросетях, сайты на Next.js, веб-сервисы, админки и дашборды." },
  { t: "Продукты", u: "/products/", s: "Страницы", d: "GEO-аудит видимости в нейросетях и бесплатные инструменты: глоссарий, каталог сервисов, сбор семантики, генераторы политики и договора.", k: "продукты инструменты генераторы семантика" },
  { t: "GEO-аудит", u: "/geo-audit/", s: "Продукты", d: `Что нейросети отвечают о вашем бизнесе и план на 90 дней. ${audit.price} или ${audit.free}.`, k: "аудит экспресс-проверка бесплатно проверка видимости" },
  { t: "Глоссарий GEO, AEO и SEO", u: "/glossary/", s: "Продукты", d: "Термины продвижения в нейросетях и поиске простыми словами.", k: "словарь термины" },
  { t: "Каталог инструментов", u: "/tools/", s: "Продукты", d: "Сервисы для SEO, GEO, веба и дизайна: цены, аналоги, работа из России.", k: "сервисы инструменты" },
  { t: "Библиотеки", u: "/libraries/", s: "Страницы", d: "Справочные базы: стартапы, инструменты, глоссарий, художественные направления и шрифты.", k: "библиотеки справочник базы" },
  { t: "Художественные направления", u: "/art-direction/", s: "Продукты", d: "Справочник стилей искусства и дизайна с примерами: от импрессионизма и ренессанса до швейцарской вёрстки и глассморфизма.", k: "художественные направления стили живописи дизайна импрессионизм швейцарская верстка глассморфизм необрутализм" },
  { t: "ИИ-агенты NikAlimp", u: "/agents/", s: "Продукты", d: "14 специализированных ИИ-агентов от брифа и вёрстки до GEO-замеров, контент-завода и мониторинга.", k: "ии агенты автоматизация команда архитектура claude code" },
  { t: "Плагины и MCP для ИИ-агентов", u: "/plugins/", s: "Продукты", d: "Каталог MCP-серверов, плагинов и CLI-проверок с подробным описанием и инструкцией по установке.", k: "плагины mcp серверы скиллы установка claude code cursor" },
  { t: "Дизайн-системы", u: "/design-systems/", s: "Продукты", d: "Дизайн-системы для сайтов и сервисов с библиотеками блоков, компонентов и анимаций.", k: "дизайн-система shadcn ui mui gravity tailwind компоненты" },
  { t: "UI-библиотеки", u: "/ui-libraries/", s: "Продукты", d: "Готовые блоки, анимации, шаблоны, иконки и Figma-киты для дизайн-систем.", k: "ui библиотеки блоки секции анимации шаблоны компоненты" },
  { t: "Бесплатные шрифты с кириллицей", u: "/fonts/", s: "Продукты", d: "Кириллические шрифты: превью, начертания, лицензии и пары для сочетания.", k: "шрифты кириллица бесплатно скачать" },
  { t: "Коллекция красивых сайтов", u: "/sites/", s: "Продукты", d: "Примеры сайтов по категориям и нишам: скриншот, разбор и ссылка на каждый.", k: "примеры сайтов референсы дизайн вдохновение галерея" },
  { t: "База стартапов России", u: "/startups/", s: "Продукты", d: "Российские стартапы и продукты: поиск, фильтры по нише, городу и статусу — кто ищет инвестиции или продаёт проект.", k: "стартапы проекты продукты инвестиции кофаундер product radar" },
  { t: "Генератор политики конфиденциальности", u: "/privacy-generator/", s: "Продукты", d: "Политика обработки персональных данных и согласие по 152-ФЗ за 5 минут. Бесплатно, копирование в Tilda и HTML.", k: "152-ФЗ персональные данные политика согласие" },
  { t: "Аудит сайта онлайн", u: "/site-audit/", s: "Продукты", d: "Бесплатный технический аудит: скорость, HTTPS, мобильная версия, robots.txt, карта сайта и 404.", k: "проверка сайта скорость pagespeed lighthouse технический аудит" },
  { t: "SEO-аудит сайта онлайн", u: "/seo-audit/", s: "Продукты", d: "Бесплатная проверка страницы: title, description, H1, тексты, разметка Schema.org, доступ для нейросетей.", k: "seo проверка страницы анализ сайта онлайн geo" },
  { t: "Генератор UTM-меток", u: "/utm-generator/", s: "Продукты", d: "Ссылки с UTM-метками для Яндекс Директа, VK Рекламы, Google Ads и Telegram: пресеты, динамические параметры, транслит." },
  { t: "Генератор QR-кода", u: "/qr-generator/", s: "Продукты", d: "QR-код для ссылки, визитки, Telegram и Wi-Fi с логотипом в центре. Скачивание в SVG, PNG и JPEG." },
  { t: "Сбор семантического ядра", u: "/semantics/", s: "Продукты", d: "Чистка запросов из Яндекс Вордстата: минус-слова, словоформы, типы запросов и структура сайта. Выгрузка в Excel и CSV.", k: "семантика семантическое ядро вордстат wordstat ключевые слова запросы минус-слова кластеризация группировка перемножитель директ" },
  { t: "Рекомендации: лайфхаки и инструкции", u: "/recommendations/", s: "Продукты", d: "Коллекция практических лайфхаков и пошаговых инструкций по SEO, GEO, нейросетям и ускорению сайтов.", k: "рекомендации лайфхаки инструкции гайды промпты seo geo search console llms.txt" },
  { t: "Бизнес-клубы России и\u00A0СНГ", u: "/business-clubs/", s: "Продукты", d: "Каталог бизнес-клубов России, Казахстана, Беларуси, Узбекистана, Армении и\u00A0Кыргызстана: условия вступления, оборот и\u00A0форматы.", k: "бизнес клубы россии снг нетворкинг атланты эквиум клуб 500 деловар терра предприниматели" },
  { t: "Внешние площадки и\u00A0соцсети для\u00A0SEO", u: "/platforms/", s: "Продукты", d: "Каталог из\u00A026\u00A0площадок и\u00A0соцсетей для\u00A0дистрибуции контента: Дзен, Хабр, VC.ru, Zenodo, Wikipedia, Telegram, YouTube, Reddit.", k: "внешние площадки соцсети дистрибуция дзен хабр vc zenodo wikipedia telegram youtube reddit linkedin threads автопостинг" },
  { t: "Календарь IT- и\u00A0маркетинг-мероприятий России и\u00A0СНГ", u: "/events/", s: "Продукты", d: "Календарь IT-конференций, форумов по маркетингу, SEO, ИИ и хакатонов в России и СНГ по месяцам: даты, города, цены и призовые фонды.", k: "календарь мероприятий конференции it маркетинг seo хакатоны highload baltic digital days риф holyjs ai journey digital almaty kolesa conf" },
  { t: "Партнёрская программа", u: "/partners/", s: "Страницы", d: "От 5 до 10 % с каждого оплаченного договора приведённого клиента. Ставка растёт слоями, калькулятор вознаграждения.", k: "партнёрка реферальная программа вознаграждение рекомендация комиссия" },
  { t: "Каталог партнёров", u: "/partners/catalog/", s: "Страницы", d: `Специалисты, которых подключаем на сложных проектах: ${getPartners().map((p) => p.role).join(", ")}.`, k: "партнёры каталог специалисты дизайнеры разработчики маркетологи исполнители" },
  ...getPartners().filter((p) => p.indexable).map((p) => ({ t: `${p.name}: ${p.role}`, u: partnerPath(p.slug), s: "Страницы", d: p.description ?? p.role, k: `партнёр ${p.category}` })),
  { t: "Этапы разработки сайта", u: "/services/#process", s: "Страницы", d: plain(processAnswer), k: "как работаю процесс этапы сроки" },
  { t: methodTitle, u: methodPath, s: "Страницы", d: plain(methodAnswer), k: "методика замер отчёт доля упоминаний" },
  { t: "Блог", u: "/blog/", s: "Страницы", d: "Статьи о GEO, AEO, SEO и AI-ready сайтах." },
  { t: "Кейсы", u: "/cases/", s: "Страницы", d: `${site.person}: больше 100 сайтов с ${site.since} года, GEO и продуктовый дизайн.`, k: "автор никита алимпиев опыт" },
  { t: "Контакты", u: "/contacts/", s: "Страницы", d: "Telegram, почта, телефон и реквизиты.", k: `телеграм почта телефон реквизиты инн ${site.email}` },
  { t: "Политика конфиденциальности", u: "/privacy-policy/", s: "Страницы", d: "Как сайт обрабатывает персональные данные." },
  { t: "Пользовательское соглашение", u: "/terms/", s: "Страницы", d: "Условия использования сайта." },
];

export function buildSearchIndex(): SearchDoc[] {
  const startupCats = Object.fromEntries(getStartupBase().categories.map((c) => [c.slug, c.name]));
  return [
    ...services.map((s) => ({
      t: s.title, u: `/services/${s.slug}/`, s: "Услуги", d: plain(s.short),
      k: s.h1, b: cut(plain([s.answer, ...s.includes.map((i) => `${i.title} ${i.text}`)].join(" "))),
    })),
    ...pages,
    ...getPosts().map((p) => ({ t: plain(p.title), u: `/blog/${p.slug}/`, s: "Блог", d: plain(p.description), b: cut(plain(p.body)) })),
    ...getTerms().map((t) => ({
      t: t.term, u: `/glossary/${t.slug}/`, s: "Глоссарий", d: plain(t.short),
      k: [t.en, t.expansion, ...t.synonyms].filter(Boolean).join(" "), b: cut(plain(t.body)),
    })),
    ...getTools().map((t) => ({
      t: t.name, u: `/tools/${t.slug}/`, s: "Инструменты", d: plain(t.short),
      k: [t.category, t.subcategory].filter(Boolean).join(" "), b: cut(plain(t.body)),
    })),
    ...getArtDirections().map((d) => ({ t: d.name, u: `/art-direction/${d.slug}/`, s: "Художественные направления", d: plain(d.short), k: d.also.join(" "), b: cut(plain(d.body)) })),
    ...getAgents().map((a) => ({ t: a.emp.name, u: `/agents/${a.slug}/`, s: "ИИ-агенты", d: plain(a.emp.speech), k: `${a.emp.tool} ${a.emp.role} ${a.floor.title}`, b: cut(plain(a.body)) })),
    ...getPlugins().map((p) => ({ t: p.name, u: `/plugins/${p.slug}/`, s: "Плагины и MCP", d: plain(p.short), k: `${p.kind} ${p.category} ${p.worksWith.join(" ")}`, b: cut(plain(p.body)) })),
    ...getRecommendations().map((r) => ({ t: plain(r.title), u: `/recommendations/${r.slug}/`, s: "Рекомендации", d: plain(r.short), k: `${r.category} ${r.tools.join(" ")}`, b: cut(plain(r.body)) })),
    ...getBusinessClubs().map((c) => ({ t: plain(c.title), u: `/business-clubs/${c.slug}/`, s: "Бизнес-клубы", d: plain(c.short), k: `${c.country} ${c.cities.join(" ")} ${c.segment} ${c.formats.join(" ")}`, b: cut(plain(c.body)) })),
    ...getBloggers().map((b) => ({ t: plain(b.title), u: `/bloggers/${b.slug}/`, s: "UGC-авторы и каналы", d: plain(b.short), k: `${b.topics.join(" ")} ${b.platforms.map((p) => p.name).join(" ")} ${b.author}`, b: cut(plain(b.body)) })),
    ...getPlatforms().map((p) => ({ t: plain(p.title), u: `/platforms/${p.slug}/`, s: "Площадки", d: plain(p.short), k: `${p.category} ${p.formats.join(" ")} ${p.regions.join(" ")} ${p.geoValue}`, b: cut(plain(p.body)) })),
    ...EVENT_SLICES.map((s) => ({ t: plain(s.h1), u: `/events/${s.slug}/`, s: "Мероприятия", d: plain(s.description), k: `${s.shortLabel} ${s.category} календарь мероприятий` })),
    ...getEvents().map((e) => ({ t: plain(e.title), u: `/events/${e.slug}/`, s: "Мероприятия", d: plain(e.short), k: `${e.category} ${e.country} ${e.city} ${e.format} ${e.organizer} ${e.topics.join(" ")}`, b: cut(plain(e.body)) })),
    ...getSystems().map((x) => ({ t: x.name, u: `/design-systems/${x.slug}/`, s: "Дизайн-системы", d: plain(x.short), k: x.frameworks.join(" "), b: cut(plain(x.about)) })),
    ...getUiLibraries().map((x) => ({ t: x.name, u: `/ui-libraries/${x.slug}/`, s: "UI-библиотеки", d: plain(x.short), k: x.frameworks.join(" "), b: cut(plain(x.about)) })),
    ...getFonts().map((f) => ({ t: `Шрифт ${f.n}`, u: `/fonts/${f.s}/`, s: "Шрифты", d: f.c ? "Для коммерции" : "Для личного использования", k: f.a.map((a) => a.n).join(" ") })),
    ...getGallerySites().map((i) => ({ t: i.n, u: `/sites/${i.s}/`, s: "Примеры сайтов", d: plain(i.t || getGalleryBase().niches[i.k]), k: getGalleryBase().niches[i.k] })),
    ...getStartupsWithPages().map((i) => ({ t: i.n, u: `/startups/${i.s}/`, s: "Стартапы", d: plain(i.t), k: i.c.map((c) => startupCats[c]).join(" ") })),
  ].map((d) => Object.fromEntries(Object.entries(d).filter(([, v]) => v)) as SearchDoc);
}
