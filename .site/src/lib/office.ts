export interface OfficeEmployee {
  id: string;
  name: string;
  tool: string;
  role: string;
  actionPill: string;
  speech: string;
  accent: string;
  hair: string;
  accessory: "glasses" | "headset" | "coffee" | "laptop" | "shield" | "visor" | "none";
  hairStyle: "short" | "bun" | "long" | "cap" | "spiky" | "hood";
  /** Индекс тона кожи в палитре спрайта (0–2). */
  skin: number;
  baseX: number; // % по ширине этажа
  minX: number;
  maxX: number;
  /** Описание для карточки на /agents/, если реплика в здании сюжетная. */
  about?: string;
  /** Кнопка в бабле здания. */
  cta?: { label: string; href: string };
}

export interface OfficeFloor {
  number: string;
  code: string;
  title: string;
  zone: string;
  theme: "build" | "geo" | "content" | "ops";
  accentHex: string;
  employees: OfficeEmployee[];
}

// Визуально в здании этажи идут снизу вверх: 01 Стратегия → 02 Разработка → 03 Продвижение.
// В массиве сверху вниз (как рисуется здание в SVG), а порядок презентации по скроллу — от 01 к 03.
export const officeFloors: OfficeFloor[] = [
  {
    number: "03",
    code: "GROWTH",
    title: "Продвижение",
    zone: "GEO, контент-завод, аналитика, заявки и мониторинг 24/7",
    theme: "geo",
    accentHex: "#7c3aed",
    employees: [
      {
        id: "geo-auditor",
        name: "GEO-аудитор",
        tool: "GEO-замер",
        role: "Видимость в ИИ",
        actionPill: "Проверяю Алису AI",
        accent: "#7c3aed",
        hair: "#1e1b4b",
        accessory: "glasses",
        hairStyle: "long",
        skin: 1,
        baseX: 14,
        minX: 10,
        maxX: 20,
        speech:
          "Я каждый месяц проверяю, что о вашем бизнесе отвечают Алиса AI, GigaChat, ChatGPT и Perplexity, и считаю долю упоминаний в цифрах.",
      },
      {
        id: "content-factory",
        name: "Главред завода",
        tool: "Content Factory",
        role: "Блог по плану",
        actionPill: "Пишу статью дня",
        accent: "#10b981",
        hair: "#064e3b",
        accessory: "coffee",
        hairStyle: "bun",
        skin: 0,
        baseX: 32,
        minX: 26,
        maxX: 38,
        speech:
          "Я веду контент-план и готовлю статьи под реальные вопросы клиентов в голосе бренда — с опорой на факты, без штампов и воды.",
      },
      {
        id: "search-analyst",
        name: "Аналитик поиска",
        tool: "Вебмастер · GSC",
        role: "Клики и позиции",
        actionPill: "Считаю клики",
        accent: "#6366f1",
        hair: "#0f172a",
        accessory: "coffee",
        hairStyle: "cap",
        skin: 1,
        baseX: 50,
        minX: 44,
        maxX: 56,
        speech:
          "Я сравниваю клики, показы и позиции за 28 дней к прошлым 28 дням и сразу ловлю страницы, которые выпали из индекса или просели.",
      },
      {
        id: "lead-router",
        name: "Диспетчер заявок",
        tool: "LeadForm · Telegram",
        role: "Сбор обращений",
        actionPill: "Ловлю заявки",
        accent: "#14b8a6",
        hair: "#3f3f46",
        accessory: "laptop",
        hairStyle: "spiky",
        skin: 0,
        baseX: 68,
        minX: 62,
        maxX: 74,
        speech:
          "Я мгновенно доставляю заявки с форм сайта в почту и Telegram, а также собираю целевые запросы из профильных чатов.",
      },
      {
        id: "health-monitor",
        name: "Дежурный монитор",
        tool: "Снимки · Сигналы",
        role: "Контроль 24/7",
        actionPill: "Снимаю метрики",
        accent: "#d97706",
        hair: "#27272a",
        accessory: "headset",
        hairStyle: "bun",
        skin: 1,
        baseX: 86,
        minX: 80,
        maxX: 90,
        speech:
          "Я каждую неделю снимаю метрики и подаю сигнал, если просел трафик, сорвалась публикация или сайту нужно внимание.",
      },
    ],
  },
  {
    number: "02",
    code: "BUILD",
    title: "Разработка",
    zone: "Дизайн-система, Next.js, разметка, QA и выкладка",
    theme: "build",
    accentHex: "#2563eb",
    employees: [
      {
        id: "art-director",
        name: "Арт-директор",
        tool: "shadcn/ui · Anti-Slop",
        role: "Дизайн-система",
        actionPill: "Подбираю токены",
        accent: "#3b82f6",
        hair: "#7c2d12",
        accessory: "coffee",
        hairStyle: "bun",
        skin: 1,
        baseX: 14,
        minX: 10,
        maxX: 20,
        speech:
          "Я собираю цвета, шрифты и компоненты в единую систему под ваш бренд и отсекаю шаблонный ИИ-дизайн ещё до первой строчки кода.",
      },
      {
        id: "frontend-dev",
        name: "Фронтенд-инженер",
        tool: "Next.js · TypeScript",
        role: "Сборка и скорость",
        actionPill: "Верстаю Next.js",
        accent: "#0ea5e9",
        hair: "#0f172a",
        accessory: "headset",
        hairStyle: "cap",
        skin: 0,
        baseX: 32,
        minX: 26,
        maxX: 38,
        speech:
          "Я верстаю быстрые страницы с чистым HTML без тяжёлых конструкторов: сайт открывается мгновенно, держит 90+ в PageSpeed и читается без JavaScript.",
      },
      {
        id: "schema-engineer",
        name: "Инженер разметки",
        tool: "Schema.org · llms.txt",
        role: "Язык для роботов",
        actionPill: "Собираю llms.txt",
        accent: "#8b5cf6",
        hair: "#312e81",
        accessory: "laptop",
        hairStyle: "short",
        skin: 2,
        baseX: 50,
        minX: 44,
        maxX: 56,
        speech:
          "Я размечаю услуги, цены, кейсы и FAQ через JSON-LD и собираю llms.txt, чтобы поисковики и нейросети цитировали вас без искажений.",
      },
      {
        id: "qa-editor",
        name: "Редактор и QA",
        tool: "Главред · Типограф",
        role: "Тексты и доступность",
        actionPill: "Чищу тексты",
        accent: "#0284c7",
        hair: "#451a03",
        accessory: "laptop",
        hairStyle: "long",
        skin: 2,
        baseX: 68,
        minX: 62,
        maxX: 74,
        speech:
          "Я прогоняю каждый текст через инфостиль и типографику, проверяю контраст, адаптивность на 360 px и работу всех форм до запуска.",
      },
      {
        id: "release-bot",
        name: "Инженер выкладки",
        tool: "Deploy Kit · Actions",
        role: "Тест → Прод",
        actionPill: "Деплою в прод",
        accent: "#059669",
        hair: "#1e293b",
        accessory: "headset",
        hairStyle: "short",
        skin: 1,
        baseX: 86,
        minX: 80,
        maxX: 90,
        speech:
          "Я сначала собираю каждое обновление на тестовом стенде, прогоняю автопроверки и только потом выкладываю в прод без простоев.",
      },
    ],
  },
  {
    number: "01",
    code: "STRATEGY",
    title: "Стратегия",
    zone: "Бриф, спецификация, база знаний, план и безопасность",
    theme: "ops",
    accentHex: "#f59e0b",
    employees: [
      {
        id: "spec-architect",
        name: "Архитектор Spec",
        tool: "Spec Coding",
        role: "Бриф и структура",
        actionPill: "Собираю spec",
        accent: "#2563eb",
        hair: "#1e293b",
        accessory: "glasses",
        hairStyle: "short",
        skin: 0,
        baseX: 18,
        minX: 12,
        maxX: 24,
        speech:
          "Я не начинаю вёрстку вслепую. Сначала разбираю бизнес, конкурентов и запросы клиентов, а затем фиксирую карту страниц и сценарии в спецификации.",
      },
      {
        id: "vault-keeper",
        name: "Хранитель базы",
        tool: "Obsidian · LLM Wiki",
        role: "Память проектов",
        actionPill: "Обновляю паспорт",
        accent: "#f59e0b",
        hair: "#78350f",
        accessory: "glasses",
        hairStyle: "long",
        skin: 0,
        baseX: 41,
        minX: 34,
        maxX: 48,
        speech:
          "Я храню паспорт каждого сайта, историю решений, договорённости и замеры в единой базе — ни одна деталь проекта не теряется.",
      },
      {
        id: "task-dispatcher",
        name: "Планировщик",
        tool: "Todoist · Календарь",
        role: "Сроки и правки",
        actionPill: "Сверяю дедлайны",
        accent: "#ea580c",
        hair: "#1e293b",
        accessory: "coffee",
        hairStyle: "short",
        skin: 2,
        baseX: 63,
        minX: 56,
        maxX: 70,
        speech:
          "Я держу ритм всех проектов: плановые созвоны, две бесплатные итерации правок в год и ежемесячные отчёты без напоминаний.",
      },
      {
        id: "security-guard",
        name: "Безопасник",
        tool: "Заголовки · Формы · Секреты",
        role: "Защита сайтов",
        actionPill: "Заделал пролом",
        accent: "#b45309",
        hair: "#1f2937",
        accessory: "shield",
        hairStyle: "cap",
        skin: 1,
        baseX: 84,
        minX: 83,
        maxX: 86,
        speech:
          "Я Безопасник: проверяю заголовки, формы и секреты сайтов. Через пролом на первом этаже сбежал Хакер. Начните поиск здесь, и я покажу первый след.",
        about:
          "Я проверяю заголовки безопасности, формы, зависимости и утечки секретов до выкладки, а найденные дыры закрываю по списку.",
      },
    ],
  },
];

export const agentCount = officeFloors.reduce((count, floor) => count + floor.employees.length, 0);

/** Хозяин здания: стоит на крыше у вывески и первым встречает гостя. */
export const officeHost: OfficeEmployee = {
  id: "nikita",
  name: "Никита Алимпиев",
  tool: "Основатель NikAlimp",
  role: "Собрал эту команду",
  actionPill: "Встречаю гостей",
  accent: "#2f6fe4",
  hair: "#3b2a20",
  accessory: "none",
  hairStyle: "short",
  skin: 0,
  baseX: 16,
  minX: 16,
  maxX: 16,
  speech:
    `Привет, я Никита. В этом здании работает моя команда из ${agentCount} агентов на трёх этажах: от стратегии до разработки и продвижения в поиске и нейросетях. Листайте вниз или нажмите на любого — он расскажет о себе.`,
};
