# nikalimp.ru

Сайт NikAlimp — GEO, SEO и AI-ready сайты. Заметка в vault: [[Сайт NikAlimp]].

## Стек
Next.js 16 (App Router, статический экспорт) + Tailwind 4 + shadcn/ui-компоненты. Шрифт Inter хранится локально (без Google Fonts — работает в РФ).

## Команды
```bash
npm install
npm run dev      # http://localhost:3010
npm run check:fast  # тесты, Типограф и TypeScript без сборки — перед коммитом
npm run build    # статический сайт в out/ (долго; локально только по просьбе Ника)
npm run preview  # просмотр out/ на http://localhost:3011
```

Полный `npm run check` со сборкой запускает `pr.yml` на каждом PR. Локально его не гоняем.

## Где что править
- `src/lib/site.ts` — имя, домен, **Telegram и почта**.
- `src/lib/services.ts` — услуги, цены, FAQ, состав GEO-аудита. Отсюда же собираются llms.txt и разметка Schema.org.
- `content/blog/*.md` — статьи (frontmatter: title, description, date, updated).
- `src/app/page.tsx` — главная.

## GEO-фундамент (генерируется при сборке)
- `/llms.txt`, `/llms-full.txt` — карта сайта для LLM.
- `/robots.txt` — открыт для GPTBot, PerplexityBot, ClaudeBot, YandexBot и др.
- `/sitemap.xml`.
- JSON-LD на каждой странице: WebSite, ProfessionalService, Person, Service, FAQPage, BlogPosting, BreadcrumbList.
- Индексация: все термины глоссария в индексе, title 40–65 символов с расшифровкой (колонка «Расшифровка» в CSV); `lastmod` только у статей; IndexNow после каждой выкладки (`scripts/indexnow.mjs`): Яндекс и `api.indexnow.org` → Bing. Поисковые кабинеты — Яндекс Вебмастер, Google Search Console, Bing Webmaster; выгрузки по субботам — `specs/reports/{yandex,gsc,bing}/`. Подробно — гайд «Сайт NikAlimp — сборка и деплой».

## Деплой
Хостинг в РФ (Vercel из России открывается нестабильно). Заливаем содержимое `out/` в корень сайта.
Домен nikalimp.ru на REG.RU → A-запись на IP хостинга.
