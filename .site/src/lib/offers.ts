// Продуктовая матрица NikAlimp: единый источник цен для главной, услуг, брифа, партнёрки и FAQ.
// features — что внутри (теги с иконкой), audience — для кого.
export type OfferFeature = {
  icon: "design" | "geo" | "admin" | "analytics" | "support" | "factory" | "collections" | "consultation";
  label: string;
  tip: string;
};

export type BundleItem = {
  title: string;
  when: string; // когда подключаем в течение года
  text: string;
  price: string;
  href: string;
};

export const support = {
  price: "100 000 ₽ в год",
  shortPrice: "100 000 ₽",
  monthlyPrice: "10 000 ₽/мес",
  monthlyYearlyTotal: "120 000 ₽",
  yearlySaving: "Выгода 20 000 ₽",
};

export const offers = {
  website: {
    title: "Новый сайт",
    features: [
      { icon: "design", label: "Эксклюзивный дизайн", tip: "Дизайн с нуля под ваш бизнес или личный бренд: без шаблонов, со своей типографикой, цветами и анимацией" },
      { icon: "geo", label: "AI-Ready и GEO-фундамент", tip: "Весь текст в HTML без JavaScript, разметка Schema.org, llms.txt и открытый доступ для ботов ChatGPT и Алисы" },
      { icon: "admin", label: "Удобная структура и блог", tip: "Отдельная страница на каждую услугу, кейсы, FAQ и готовый раздел блога под поисковый спрос" },
      { icon: "analytics", label: "Аналитика и заявки", tip: "Хостинг в РФ, SSL, Яндекс Метрика с целями, Вебмастер, Search Console и уведомления в Telegram" },
    ] as OfferFeature[],
    audience: "бизнесу, стартапам и экспертам",
    price: "150 000 ₽",
    href: "/services/website/",
  },
  contentFactory: {
    title: "Контент-завод",
    price: "50 000 ₽",
    href: "/services/content-factory/",
  },
  collections: {
    title: "Коллекции",
    price: "30 000 ₽",
    href: "/services/collections/",
  },
  consultation: {
    title: "Консультация",
    price: "20 000 ₽",
    href: "/services/consultation/",
  },
  bundle: {
    title: "Комплекс: новый сайт + рост на год",
    months: 12,
    // 250 000 ₽ / 12 = 20 833,33 ₽. Рассрочку оформляет банк-партнёр, его условия называем до договора.
    monthlyPrice: "20 834 ₽",
    saving: "Выгода 100 000 ₽",
    price: "250 000 ₽",
    oldPrice: "350 000 ₽",
    items: [
      { title: "Консультация", when: "Старт", text: "Разбираем нишу и конкурентов, собираем план на год", price: "20 000 ₽", href: "/services/consultation/" },
      { title: "Новый сайт", when: "1 месяц", text: "Страница на каждую услугу, понятная людям и нейросетям", price: "150 000 ₽", href: "/services/website/" },
      { title: "Контент-завод", when: "2 месяц", text: "Запускаем блог: темы из запросов клиентов и автопубликация", price: "50 000 ₽", href: "/services/content-factory/" },
      { title: "Коллекции", when: "3 месяц", text: "Добавляем справочник, который приводит людей по точным запросам", price: "30 000 ₽", href: "/services/collections/" },
      { title: "Администрирование", when: "Весь год", text: "Следим за сайтом, вносим правки и показываем цифры в кабинете", price: "100 000 ₽", href: "/services/website-support/" },
    ] as BundleItem[],
  },
};
