import fs from "node:fs";
import path from "node:path";
import { typograf } from "./typograf.mjs";

// Коллекция «Календарь IT- и маркетинг-мероприятий России и СНГ»: Library/Events/<slug>.md.
export const EVENT_CATEGORIES = [
  "IT и\u00A0разработка",
  "Маркетинг, SEO и\u00A0диджитал",
  "ИИ, данные и\u00A0продукты",
  "Хакатоны",
] as const;

export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export const EVENT_COUNTRIES = [
  "Россия",
  "Казахстан",
  "Беларусь",
  "Узбекистан",
  "Армения",
  "Онлайн / СНГ",
] as const;

export type EventCountry = (typeof EVENT_COUNTRIES)[number];

export const EVENT_FORMATS = ["Офлайн", "Гибрид", "Онлайн"] as const;
export type EventFormat = (typeof EVENT_FORMATS)[number];

export const MONTHS_RU = [
  { num: 1, name: "Январь", short: "Янв" },
  { num: 2, name: "Февраль", short: "Фев" },
  { num: 3, name: "Март", short: "Мар" },
  { num: 4, name: "Апрель", short: "Апр" },
  { num: 5, name: "Май", short: "Май" },
  { num: 6, name: "Июнь", short: "Июн" },
  { num: 7, name: "Июль", short: "Июл" },
  { num: 8, name: "Август", short: "Авг" },
  { num: 9, name: "Сентябрь", short: "Сен" },
  { num: 10, name: "Октябрь", short: "Окт" },
  { num: 11, name: "Ноябрь", short: "Ноя" },
  { num: 12, name: "Декабрь", short: "Дек" },
] as const;

export type TechEvent = {
  slug: string;
  name: string;
  title: string;
  seoTitle?: string;
  description: string;
  short: string;
  category: EventCategory;
  country: EventCountry;
  city: string;
  format: EventFormat;
  month: number; // 1..12
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  datesLabel: string;
  datePrecision: "exact" | "typical";
  price: string;
  isFree: boolean;
  scale: string;
  organizer: string;
  website: string;
  audience: string;
  prizePool?: string;
  topics: string[];
  date: string;
  updated?: string;
  related: string[];
  body: string;
  faq: { q: string; a: string }[];
};

const dir = path.join(process.cwd(), "../Library/Events");
const list = (s = "") => s.split(",").map((x) => x.trim()).filter(Boolean);
const norm = (s: string) => s.replace(/\u00a0/g, " ").trim();

function parseCategory(raw: string | undefined): EventCategory {
  if (raw) {
    const n = norm(raw);
    const match = EVENT_CATEGORIES.find((c) => norm(c) === n);
    if (match) return match;
  }
  return EVENT_CATEGORIES[0];
}

function parseCountry(raw: string | undefined): EventCountry {
  if (raw) {
    const n = norm(raw);
    const match = EVENT_COUNTRIES.find((c) => norm(c) === n);
    if (match) return match;
  }
  return EVENT_COUNTRIES[0];
}

function parseFormat(raw: string | undefined): EventFormat {
  if (raw) {
    const n = norm(raw);
    const match = EVENT_FORMATS.find((f) => norm(f) === n);
    if (match) return match;
  }
  return "Гибрид";
}

function parse(file: string): TechEvent | null {
  const raw = fs.readFileSync(path.join(dir, file), "utf8");
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) return null;
  const meta: Record<string, string> = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^"|"$/g, "");
  }
  const slug = file.replace(/\.md$/, "");
  const body = m[2].trim();
  const faqPart = body.split(/^## Частые вопросы\s*$/m)[1] ?? "";
  const faq = faqPart
    .split(/^### /m)
    .slice(1)
    .map((b) => {
      const [q, ...a] = b.split("\n");
      return { q: typograf(q.trim()), a: typograf(a.join(" ").replace(/\s+/g, " ").trim()) };
    })
    .filter((x) => x.q && x.a);

  const monthNum = Math.min(12, Math.max(1, Number.parseInt(meta.month ?? "1", 10) || 1));

  return {
    slug,
    name: typograf(meta.name ?? meta.title ?? slug),
    title: typograf(meta.title ?? slug),
    seoTitle: meta.seoTitle ? typograf(meta.seoTitle) : undefined,
    description: typograf(meta.description ?? ""),
    short: typograf(meta.short ?? ""),
    category: parseCategory(meta.category),
    country: parseCountry(meta.country),
    city: typograf(meta.city ?? "Онлайн"),
    format: parseFormat(meta.format),
    month: monthNum,
    startDate: meta.startDate ?? "2027-01-15",
    endDate: meta.endDate ?? meta.startDate ?? "2027-01-16",
    datesLabel: typograf(meta.datesLabel ?? ""),
    datePrecision: meta.datePrecision === "exact" ? "exact" : "typical",
    price: typograf(meta.price ?? "По\u00A0запросу"),
    isFree: meta.isFree === "true",
    scale: typograf(meta.scale ?? ""),
    organizer: typograf(meta.organizer ?? ""),
    website: meta.website ?? "",
    audience: typograf(meta.audience ?? ""),
    prizePool: meta.prizePool ? typograf(meta.prizePool) : undefined,
    topics: list(meta.topics).map((t) => typograf(t)),
    date: meta.date ?? "2026-12-14",
    updated: meta.updated || undefined,
    related: list(meta.related),
    body: body.split(/(```[\s\S]*?```)/).map((part) => (part.startsWith("```") ? part : typograf(part))).join(""),
    faq,
  };
}

let cache: TechEvent[] | null = null;

export function getEvents(): TechEvent[] {
  if (cache) return cache;
  if (!fs.existsSync(dir)) return (cache = []);
  return (cache = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".md") && !f.startsWith("_"))
    .map(parse)
    .filter((x): x is TechEvent => !!x)
    .sort((a, b) => a.month - b.month || a.startDate.localeCompare(b.startDate) || a.name.localeCompare(b.name, "ru")));
}

export const getEvent = (slug: string) => getEvents().find((e) => e.slug === slug);

export function eventHost(website: string): string {
  return website.replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, "");
}

export function monthName(month: number): string {
  return MONTHS_RU.find((m) => m.num === month)?.name ?? "Январь";
}

export function eventAttendanceMode(format: EventFormat): string {
  if (format === "Онлайн") return "https://schema.org/OnlineEventAttendanceMode";
  if (format === "Гибрид") return "https://schema.org/MixedEventAttendanceMode";
  return "https://schema.org/OfflineEventAttendanceMode";
}

export type EventSlice = {
  slug: "hackathons" | "marketing" | "it" | "ai";
  category: EventCategory;
  shortLabel: string;
  h1: string;
  seoTitle: string;
  description: string;
  intro: string;
  guideTitle: string;
  guideLead: string;
  guidePoints: { title: string; text: string }[];
  faq: { q: string; a: string }[];
};

export const EVENT_SLICES: EventSlice[] = [
  {
    slug: "hackathons",
    category: "Хакатоны",
    shortLabel: "Хакатоны",
    h1: "Хакатоны России и\u00A0СНГ: календарь, призы и\u00A0условия",
    seoTitle: "Хакатоны России и\u00A0СНГ: календарь и\u00A0призовые фонды",
    description: "Календарь IT- и\u00A0ИИ-хакатонов в\u00A0России и\u00A0СНГ по\u00A0месяцам: Лидеры цифровой трансформации, Цифровой прорыв, Yandex Cup, MORE.Tech, True Tech Hack и\u00A0Т-Банк.",
    intro: "Подборка главных бесплатных хакатонов и чемпионатов по программированию и ИИ в России и СНГ. Сравните призовые фонды, длительность этапов, требования к команде и шанс получить оффер.",
    guideTitle: "Как\u00A0выигрывать на\u00A0IT-хакатонах и\u00A0не\u00A0выгорать",
    guideLead: "Команды проигрывают не\u00A0из-за\u00A0слабого кода, а\u00A0из-за\u00A0попытки собрать комбайн за\u00A048\u00A0часов. Три правила помогают доходить до\u00A0призовых мест стабильно.",
    guidePoints: [
      {
        title: "Фиксируйте рабочий бейзлайн в\u00A0первые 12\u00A0часов.",
        text: "На\u00A0защите жюри ценит живое демо, которое открывается по\u00A0ссылке без\u00A0падений. Сначала поднимите сквозной сценарий, а\u00A0улучшения метрик и\u00A0дизайн накручивайте сверху.",
      },
      {
        title: "Распределяйте роли до\u00A0старта.",
        text: "Сильная пятёрка для\u00A0продуктовых треков вроде ЛЦТ или\u00A0MORE.Tech: бэкенд, фронтенд, ML-инженер, дизайнер и\u00A0спикер-продакт, который держит тайминг и\u00A0готовит питч.",
      },
      {
        title: "Сверяйте решение с\u00A0чекпоинтами трекеров.",
        text: "Задавайте менторам от постановщика прямые вопросы о критериях жюри: иногда бизнес-метрика или удобство интеграции весит больше, чем +1 % к точности модели.",
      },
    ],
    faq: [
      {
        q: "Сколько стоит участие в\u00A0крупных хакатонах России и\u00A0СНГ?",
        a: "Все крупные государственные и\u00A0корпоративные хакатоны (ЛЦТ, «Цифровой прорыв», Yandex Cup, True Tech Hack, MORE.Tech, Т-Банк) полностью бесплатны для\u00A0участников.",
      },
      {
        q: "Где искать команду, если я участвую один?",
        a: "На\u00A0каждом хакатоне за\u00A01⁠–⁠2\u00A0недели до\u00A0старта открывается биржа участников или\u00A0Telegram-чат знакомств. Для\u00A0одиночек без\u00A0команды идеально подходит личный чемпионат Yandex Cup.",
      },
      {
        q: "Какие призовые фонды бывают на\u00A0российских хакатонах?",
        a: "На корпоративных 48-часовых хакатонах разыгрывают 1⁠–⁠3 млн ₽, на финале «Цифрового прорыва» — до 10 млн ₽, а в «Лидерах цифровой трансформации» — до 40⁠–⁠50 млн ₽ по всем задачам.",
      },
    ],
  },
  {
    slug: "marketing",
    category: "Маркетинг, SEO и\u00A0диджитал",
    shortLabel: "Маркетинг и\u00A0SEO",
    h1: "Конференции по\u00A0маркетингу, SEO и\u00A0digital в\u00A0России и\u00A0СНГ",
    seoTitle: "Конференции по маркетингу, SEO и digital в РФ и СНГ",
    description: "Календарь главных конференций по\u00A0SEO, GEO, трафику, рекламе и\u00A0e-commerce: Baltic Digital Days, Optimization, Суровый Питерский, РИФ, eTarget и\u00A0НРФ.",
    intro: "Годовое расписание профильных конференций по\u00A0поисковому маркетингу (SEO и\u00A0GEO), платному трафику, Telegram, брендингу и\u00A0e-commerce в\u00A0России и\u00A0СНГ.",
    guideTitle: "Как\u00A0выбрать маркетинговую конференцию под\u00A0задачу бизнеса",
    guideLead: "Разные форумы дают разную отдачу: одни закрывают технические вопросы поиска и\u00A0рекламы, другие помогают найти крупных корпоративных клиентов.",
    guidePoints: [
      {
        title: "За SEO и GEO — на Baltic Digital Days и Optimization.",
        text: "Августовский BDD в Калининграде даёт живые эксперименты и агентское комьюнити, а ноябрьская Optimization в Москве — кейсы крупных инхаус-команд и доклады представителей поисковиков.",
      },
      {
        title: "За трафиком, Telegram и контентом — в Питер и Нижний.",
        text: "Суровый Питерский Форум в\u00A0октябре и\u00A0весенняя «Диджитал Оттепель» дают максимальную плотность рабочих связок по\u00A0соцсетям, креативу и\u00A0перформансу.",
      },
      {
        title: "За B2B-клиентами и e-commerce — на ECOM Expo, РИФ и НРФ.",
        text: "На\u00A0выставках и\u00A0федеральных форумах высокая доля директоров по\u00A0маркетингу и\u00A0собственников интернет-магазинов, с\u00A0которыми можно назначить встречи заранее.",
      },
    ],
    faq: [
      {
        q: "На\u00A0каких конференциях разбирают продвижение в\u00A0нейросетях (GEO и\u00A0AEO)?",
        a: "Больше всего практических докладов по\u00A0GEO, Алисе AI и\u00A0Google AI Overviews выходит на\u00A0Baltic Digital Days (август) и\u00A0Optimization (ноябрь).",
      },
      {
        q: "Есть\u00A0ли\u00A0бесплатные маркетинговые форумы и\u00A0выставки?",
        a: "Да, ECOM Expo бесплатна для\u00A0интернет-магазинов и\u00A0селлеров, на\u00A0выставочную часть РИФ часто открывают бесплатный проход, а\u00A0Digital Almaty бесплатен по\u00A0регистрации.",
      },
      {
        q: "Когда выгоднее покупать билеты на\u00A0маркетинговые форумы?",
        a: "За 3⁠–⁠5 месяцев до начала на волне Early Bird — разница с финальной ценой перед мероприятием обычно составляет 30⁠–⁠45 %.",
      },
    ],
  },
  {
    slug: "it",
    category: "IT и\u00A0разработка",
    shortLabel: "IT и\u00A0разработка",
    h1: "IT-конференции для\u00A0разработчиков в\u00A0России и\u00A0СНГ",
    seoTitle: "IT-конференции для\u00A0разработчиков в\u00A0России и\u00A0СНГ",
    description: "Календарь инженерных IT-конференций в\u00A0России и\u00A0СНГ по\u00A0месяцам: HighLoad++, HolyJS, Heisenbug, DevOpsConf, TeamLead Conf, DUMP, CodeFest и\u00A0Kolesa Conf.",
    intro: "Инженерный календарь конференций по\u00A0бэкенду, фронтенду, QA, DevOps, Python и\u00A0управлению разработкой в\u00A0Москве, регионах России, Казахстане и\u00A0онлайн.",
    guideTitle: "Как\u00A0выстроить годовой план конференций для\u00A0IT-отдела",
    guideLead: "Чтобы учебный бюджет компании окупался, распределяйте поездки между узкими техническими форумами и региональными многопоточными площадками.",
    guidePoints: [
      {
        title: "Сеньорам и архитекторам — профильные конференции.",
        text: "HighLoad++, HolyJS, Heisenbug, DevOpsConf, Moscow Python Conf и\u00A0TeamLead Conf проходят через\u00A0строгий программный комитет и\u00A0дают прикладную глубину без\u00A0воды.",
      },
      {
        title: "Кросс-функциональным командам — региональные хабы.",
        text: "CodeFest в\u00A0Новосибирске, DUMP в\u00A0Екатеринбурге, «Стачка» и\u00A0Kolesa Conf в\u00A0Алматы дешевле московских форумов и\u00A0закрывают сразу бэкенд, фронт, QA и\u00A0дизайн.",
      },
      {
        title: "Распределённым командам — онлайн-сезоны.",
        text: "Podlodka Crew и\u00A0онлайн-тарифы JUG Ru Group / Онтико позволяют подключать разработчиков из\u00A0любого города без\u00A0затрат на\u00A0перелёты и\u00A0отели.",
      },
    ],
    faq: [
      {
        q: "Какие IT-конференции считаются самыми сильными по\u00A0техническому уровню?",
        a: "Наиболее строгий отбор докладов — у серий «Онтико» (HighLoad++, DevOpsConf, TeamLead Conf, Moscow Python Conf) и JUG Ru Group (HolyJS, Heisenbug).",
      },
      {
        q: "Какие крупные конференции проходят за\u00A0пределами Москвы?",
        a: "Главные региональные и СНГ-площадки — CodeFest (Новосибирск), DUMP (Екатеринбург), «Стачка» (Ульяновск и СПб) и Kolesa Conf (Алматы).",
      },
      {
        q: "Можно\u00A0ли\u00A0купить билет дешевле без\u00A0корпоративного бюджета?",
        a: "Да, у\u00A0JUG Ru Group есть отдельные личные билеты Personal, а\u00A0онлайн-тарифы «Онтико» и\u00A0региональные конференции стоят в\u00A02⁠–⁠3\u00A0раза дешевле московского офлайна.",
      },
    ],
  },
  {
    slug: "ai",
    category: "ИИ, данные и\u00A0продукты",
    shortLabel: "ИИ и продукты",
    h1: "Конференции по\u00A0ИИ, данным и\u00A0продуктам в\u00A0России и\u00A0СНГ",
    seoTitle: "Конференции по ИИ, данным и продуктам в РФ и СНГ",
    description: "Календарь форумов по\u00A0искусственному интеллекту, облакам, стартапам и\u00A0продакт-менеджменту: AI Journey, Yandex Scale, ЦИПР, ProductCamp, Startup Village и\u00A0Digital Bridge.",
    intro: "Ключевые конференции по\u00A0генеративному ИИ, LLM, облачным платформам, венчуру и\u00A0управлению цифровыми продуктами в\u00A0России, Казахстане, Беларуси, Узбекистане и\u00A0Армении.",
    guideTitle: "Какие ИИ- и\u00A0продуктовые форумы дают максимум пользы",
    guideLead: "В\u00A0этом треке собраны как\u00A0бесплатные технологические саммиты экосистем, так\u00A0и\u00A0крупнейшие стартап-форумы СНГ.",
    guidePoints: [
      {
        title: "За LLM, облаками и наукой — на Yandex Scale и AI Journey.",
        text: "Обе конференции бесплатны по\u00A0регистрации и\u00A0дают прямой доступ к\u00A0анонсам YandexGPT, GigaChat, ML-платформ и\u00A0реальным кейсам внедрения в\u00A0крупных компаниях.",
      },
      {
        title: "За продакт-менеджментом — на ProductCamp Russia.",
        text: "Формат баркемпа с\u00A0голосованием сообщества убирает рекламные выступления и\u00A0собирает сильных CPO и\u00A0продактов дважды в\u00A0год.",
      },
      {
        title: "За стартапами, венчуром и экспортом — в Сколково и СНГ.",
        text: "Startup Village, Digital Bridge в\u00A0Астане, ICTWEEK в\u00A0Ташкенте, DigiTec в\u00A0Ереване и\u00A0TIBO в\u00A0Минске открывают доступ к\u00A0инвесторам, технопаркам и\u00A0корпоративным пилотам.",
      },
    ],
    faq: [
      {
        q: "Какие конференции по ИИ можно посетить бесплатно?",
        a: "Бесплатно по\u00A0предварительной регистрации открыты AI Journey, Yandex Scale, ProductCamp, Startup Village, Digital Bridge, ICTWEEK Uzbekistan, TIBO и\u00A0выставка DigiTec.",
      },
      {
        q: "Где искать инвесторов и\u00A0корпоративных заказчиков стартапу из\u00A0СНГ?",
        a: "Самые сильные питч-площадки и\u00A0стартап-аллеи работают на\u00A0Startup Village (май, Москва), Digital Bridge (октябрь, Астана) и\u00A0DigiTec (октябрь, Ереван).",
      },
      {
        q: "Нужны ли визы гражданам РФ для форумов в Казахстане, Узбекистане, Беларуси и Армении?",
        a: "Нет, во все четыре страны граждане России въезжают без визы — достаточно действующего заграничного паспорта.",
      },
    ],
  },
];

export function getEventSlice(slug: string): EventSlice | undefined {
  return EVENT_SLICES.find((s) => s.slug === slug);
}

export function getEventsBySlice(slug: EventSlice["slug"]): TechEvent[] {
  const slice = getEventSlice(slug);
  if (!slice) return [];
  return getEvents().filter((e) => e.category === slice.category);
}

export function sliceForCategory(category: EventCategory): EventSlice | undefined {
  return EVENT_SLICES.find((s) => s.category === category);
}

