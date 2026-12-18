// Офферы формы заявки (LeadForm) по типу страницы. 18.11.2026: трафик сайта информационный —
// глоссарий, стартапы, инструменты, шрифты (Search Console), — поэтому у каждой страницы свой первый шаг, а не один «закажите сайт».
// id уходит в заявку и в цель Метрики lead — по нему видно, какой оффер работает.
import { offers, support } from "./offers";
import { audit } from "./services";

export type LeadOffer = {
  id: string;
  eyebrow: string;
  title: string;
  text: string;
  button: string;
  /** Подсказка для поля «Задача» */
  task: string;
};

const o = (x: LeadOffer) => x;

export const leadOffers = {
  site: o({ id: "site", eyebrow: "Сайт под ключ", title: "Получите структуру и смету вашего сайта", text: `Напишите, какой сайт нужен. Зададим пару вопросов, предложим структуру и назовём точную цену. Новый сайт — ${offers.website.price}, бандл с годом администрирования, контент-заводом, коллекциями и консультацией — ${offers.bundle.price} вместо ${offers.bundle.oldPrice}.`, button: "Получить план сайта и смету", task: "Какой сайт нужен и для чего" }),
  personal: o({ id: "personal", eyebrow: "Новый сайт", title: "Сайт на ваше имя, который находят и советуют", text: `Эксклюзивный дизайн, структура под спрос, разметка Schema.org и llms.txt — ${offers.website.price}, 2⁠–⁠4 недели. В бандле с годом роста — ${offers.bundle.price}. Напишите, чем вы занимаетесь, и мы предложим структуру.`, button: "Получить структуру и смету", task: "Чем вы занимаетесь и кому продаёте" }),
  corporate: o({ id: "corporate", eyebrow: "Новый сайт", title: "Сайт компании, который приводит заявки из поиска и нейросетей", text: `Страница на каждую услугу, эксклюзивный дизайн, блог и GEO-фундамент — ${offers.website.price}. С годом администрирования, контент-заводом, коллекциями и консультацией — ${offers.bundle.price} вместо ${offers.bundle.oldPrice}.`, button: "Получить структуру и смету", task: "Что продаёт компания и что не так с текущим сайтом" }),
  geo: o({ id: "geo", eyebrow: "GEO-аудит", title: "Узнайте, что нейросети говорят о вашем бизнесе", text: `Проверим ChatGPT, Алису AI, GigaChat, Perplexity и DeepSeek по запросам ваших клиентов. Покажем, кого советуют вместо вас и почему. Экспресс-проверка — ${audit.express.price}, полный аудит — ${audit.price}.`, button: "Получить GEO-разбор", task: "Город, услуги и 2⁠–⁠3 конкурента" }),
  seo: o({ id: "seo", eyebrow: "Аудит сайта", title: "Посмотрим ваш сайт и покажем, что мешает заявкам", text: "Пришлите адрес сайта. Проверим индексацию, тексты, разметку и доступ для нейросетей и пришлём список приоритетных правок. Бесплатно.", button: "Увидеть ошибки сайта", task: "Что беспокоит: мало заявок, нет в поиске, старый дизайн" }),
  support: o({ id: "support", eyebrow: "Поддержка сайта", title: "Администрирование сайта без штатного программиста", text: `Мы поддерживаем проекты под ключ: отчёт каждый месяц о посещаемости, заявках, позициях и упоминаниях в нейросетях, новые инструменты и 2 итерации правок в год. Подписка — ${support.monthlyPrice}, за год — ${support.price} (${support.yearlySaving.toLowerCase()}), а в бандле с новым сайтом за ${offers.bundle.price} первый год включён.`, button: "Получить план поддержки", task: "Адрес сайта и на чём он сделан" }),
  analytics: o({ id: "analytics", eyebrow: "Веб-аналитика", title: "Настроим учёт заявок и\u00A0источников без\u00A0расхождений", text: "Яндекс Метрика, цели форм и\u00A0мессенджеров, сегмент трафика из\u00A0нейросетей и\u00A0передача UTM в\u00A0CRM. От\u00A025\u00A0000\u00A0₽ за\u00A03\u2060–\u20605\u00A0дней.", button: "Получить план настройки", task: "Адрес сайта, какая CRM и\u00A0где сейчас теряются заявки" }),
  content: o({ id: "content", eyebrow: "Контент-завод", title: "Блог, который пишется и выходит без вас", text: `Статьи под запросы клиентов, обложки, посты в Telegram и Max и отчёт раз в неделю. Запуск под ключ — ${offers.contentFactory.price}, ведение — от 10 000 ₽ в месяц.`, button: "Получить контент-план", task: "Адрес сайта и тема блога" }),
  collections: o({ id: "collections", eyebrow: "Коллекции", title: "Запустим программный SEO-раздел под спрос вашей ниши", text: `Глоссарий, каталог, сравнения или база знаний с разметкой Schema.org и перелинковкой на услуги. Запуск под ключ — ${offers.collections.price}.`, button: "Подобрать формат коллекции", task: "Адрес сайта и что ищут ваши клиенты" }),
  consultation: o({ id: "consultation", eyebrow: "Консультация", title: "Разберём ваш сайт и соберём план роста на 90 дней", text: `Предварительный аудит, созвон 60⁠–⁠90 минут в Zoom, запись и письменный план приоритетных шагов — ${offers.consultation.price}.`, button: "Записаться на консультацию", task: "Адрес сайта и главные вопросы к встрече" }),
  marketing: o({ id: "marketing", eyebrow: "Сайт для рекламы", title: "Реклама приводит людей — сайт превращает их в заявки", text: `Собираем сайты со страницей на каждую услугу, целями в Метрике и формой заявки. Тогда видно, сколько стоит клиент из Директа, VK Рекламы и поиска. Новый сайт — ${offers.website.price}.`, button: "Получить структуру и смету", task: "Где вы рекламируетесь и что продаёте" }),
  service: o({ id: "service", eyebrow: "Веб-сервис", title: "Личный кабинет, админка или MVP под ключ", text: "Next.js и Supabase, спецификация до старта и фиксированная цена. MVP — от 4 недель, клиентская часть — от 300 000 ₽.", button: "Получить оценку сервиса", task: "Что должен делать сервис и для кого" }),
  agents: o({ id: "agents", eyebrow: "ИИ-агенты", title: "Разберём процесс и покажем, что отдать агенту", text: "Напишите, что делаете руками каждый день: заявки, ответы, отчёты. Предложим сценарий и назовём цену. Один сценарий — от 50 000 ₽, агент с базой знаний — от 150 000 ₽.", button: "Получить сценарий агента", task: "Что делаете руками и в каких сервисах" }),
  telegram: o({ id: "telegram", eyebrow: "Telegram", title: "Соберём бота или Mini App под ваши продажи", text: "Напишите, что человек должен сделать в Telegram: записаться, купить, оставить заявку. Подскажем, хватит ли бота, и назовём цену. Бот — от 60 000 ₽, Mini App — от 200 000 ₽.", button: "Получить план бота", task: "Что должен делать бот и с чем его связать" }),
  startup: o({ id: "startup", eyebrow: "Для основателей", title: "Лендинг или MVP для вашего стартапа", text: "Соберём лендинг, который находят в поиске и нейросетях, или MVP с главным сценарием за 4⁠–⁠6 недель. Ваш проект уже в базе? Напишите — обновим описание бесплатно.", button: "Получить план запуска", task: "Название проекта и что нужно: лендинг, MVP, обновить карточку" }),
  "startup-publication": o({ id: "startup-publication", eyebrow: "Для основателей", title: "Заявка на размещение или текст", text: "Расскажите о проекте и выберите услугу.", button: "Отправить заявку", task: "Название проекта, тема статьи или продукт для сравнения" }),
  design: o({ id: "design", eyebrow: "Дизайн сайта", title: "Сайт с эксклюзивным дизайном, а не шаблоном", text: `Свой визуал, шрифты и анимация под ваш характер — и разметка, чтобы сайт находили в Яндексе и нейросетях. Новый сайт — ${offers.website.price}, бандл с годом роста — ${offers.bundle.price}.`, button: "Получить концепцию и смету", task: "Какой сайт нужен и какие сайты вам нравятся" }),
  audit: o({ id: "audit", eyebrow: "План исправлений", title: "Разберём этот отчёт и составим план", text: "Оставьте контакт, и мы бесплатно напишем: что исправить сначала, сколько это займёт и что вы можете сделать сами.", button: "Получить план исправлений", task: "Что для вас главное: заявки, позиции, нейросети" }),
  "hacker-quest-1m": o({ id: "hacker-quest-1m", eyebrow: "Приз за квест", title: "Скидка 12 345 ₽ за поимку Хакера", text: "Скидка 12 345 ₽ на разработку сайта или услуги при заказе.", button: "Забрать скидку 12 345 ₽", task: "Какая услуга нужна" }),
} satisfies Record<string, LeadOffer>;

export type LeadOfferId = keyof typeof leadOffers;

// Термины, по которым в Search Console приходят коммерческие запросы (18.11.2026) — свой оффер точнее, чем оффер категории
const termOffer: Record<string, LeadOfferId> = {
  "website-maintenance": "support", "website-administration": "support",
  "seo-audit": "seo", audit: "seo", "ux-audit": "seo", "content-audit": "seo", "technical-seo": "seo",
  "promo-website": "corporate", landing: "corporate", "landing-page": "corporate", "corporate-website": "corporate", portfolio: "personal", "personal-brand": "personal",
  mvp: "service",
  "ai-agent": "agents", "multi-agent-system": "agents", "process-automation": "agents", "ai-workflow-automation": "agents", n8n: "agents",
  "telegram-bot": "telegram", "mini-app": "telegram",
};

/** Оффер по категории глоссария или каталога инструментов */
export function offerForCategory(category: string): LeadOfferId {
  if (/GEO|AI-поиск|AI и LLM/i.test(category)) return "geo";
  if (/^SEO/i.test(category)) return "seo";
  if (/Контент|копирайт|Telegram|соцсет/i.test(category)) return "content";
  if (/Маркетинг|аналитик/i.test(category)) return "marketing";
  if (/Product|Веб-разработка|Хостинг|No-code/i.test(category)) return "service";
  if (/дизайн|бренд|UI/i.test(category)) return "design";
  return "site";
}

export function offerForTerm(slug: string, category: string): LeadOfferId {
  return termOffer[slug] ?? offerForCategory(category);
}

/** Оффер статьи блога по адресу: статьи про нейросети и эксперимент — GEO, про личный сайт — личный сайт, остальное — сайт компании */
export function offerForPost(slug: string): LeadOfferId {
  if (/personal-website/.test(slug)) return "personal";
  if (/geo|ai-|alice|chatgpt|nejros|llms|eksperiment|experiment|semrush|company-facts|kompanii/.test(slug)) return "geo";
  if (/telegram/.test(slug)) return "content";
  return "corporate";
}
