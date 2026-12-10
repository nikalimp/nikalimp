# nikalimp.ru — статус

Этап: живой сайт, развитие. Карточка — [[Сайт NikAlimp]] (Network/Products). Стандарт — «AI-Ready сайт — стандарт», «Публикация — стандарт».

## Как устроено
- Код — `.site/` в публичном репозитории nikalimp/nikalimp (с 12.11.2026; раньше — vault NikitOS). При сборке читает `Library/*` этого репозитория. Минуты Actions у публичного репозитория бесплатные.
- Выкладка — deploy-kit (`.github/workflows/deploy.yml`, паспорт `publish.json` в корне): SSH на REG.RU, запасной путь FTP. PR агента — `pr.yml`: check → автослияние → выкладка.
- Перед выкладкой — `npm run check` (стартер): объём 250+ слов, title/description, geo-check, Главред, реквизиты. Проектные настройки — `scripts/check.local.mjs`.
- Редиректы — `public/.htaccess` (Apache включён в ISPmanager 17.10.2026), список — `scripts/redirects.json`. HTTPS — галочкой в панели.
- Адреса — английские слова (стандарт §2.2) с 17.10 (разделы) и 23.10 (статьи, термины, /privacy-policy/).

## Обновления
- 2026-10-23: web:sync — отчёт `specs/reports/update-2026-10-23.md`.
- 2026-11-14: неделя 09–15.11 — отчёт `content/factory/reports/2026-11-14-weekly.md` (+ PDF), разбор Search Console и чек-лист из 11 пунктов — `specs/reports/gsc/2026-11-14.md` (ждёт ответа Ника, сайт не менялся); 5 статей 16–20.11 в очереди `ready`.
- 2026-11-18: конверсия в заявку — отчёт `specs/reports/conversion-2026-11-18.md`. Форма заявки на всех страницах (`LeadForm` → `public/api/lead.php`), офферы по разделам (`src/lib/lead-offers.ts`), цели Метрики, главная пересобрана; история — на /cases/, этапы — на /services/#process.
- 2026-11-26: сравнения `/tools/compare/` — только белый список из 207 пар с показами в Search Console (от 3 за 90 дней или клик) и визитами в Метрике; было 11 851. Список — `src/lib/compare-keep.json`, обновлять `npm run compare:keep` после свежей выгрузки (только растёт). Остальные адреса — 301 на карточку первого инструмента (`public/.htaccess`).
- 2026-11-29: квест «Побег Хакера» — пролом и Безопасник в здании на главной, Хакер на /agents/, трекер 10 страниц (`src/lib/quest.ts`, `hacker-tracker.tsx`, localStorage), таймер 60 с и форма `offer: hacker-quest-1m`. Цели Метрики: quest_start, quest_caught, lead. Трекер грузится только участникам.

- 2026-11-30: контакт сайта — @nikitaaalimpiev (`site.telegram`, канал остаётся @nikitaalimpiev); тексты формы и офферов — по новому Tone of Voice; заявки из Telegram — плагин bb «Telegram CRM» (vault, `.bb-telegram/`).
- 2026-12-01: услуги «ИИ-агенты и автоматизация» и «Telegram-боты и Mini Apps» (`src/lib/services.ts`), офферы `agents` и `telegram` (`src/lib/lead-offers.ts`), хаб `/services/` — шесть услуг.
- 2026-12-10: навигация — 4 пункта в шапке, мега-меню «Инструменты», подвал-карта сайта (PR #69). Кнопка «Обсудить проект» открывает форму записи. Запись (`public/api/booking.php`): занятость через Google Calendar freeBusy, событие с Google Meet и приглашение клиенту на почту; поля формы — имя, Telegram, почта, задача.

## Долги
- Запись на консультацию: положить ключи `google` в `/var/www/u3672757/data/account/config.php` (образец — `scripts/account-config.example.php`, токен — `node scripts/google-calendar-token.mjs`). До этого форма не видит занятость в Google Календаре и не создаёт встречи (Ник).
- Заявки в Telegram: положить на сервер `/var/www/u3672757/data/leads/config.php` с bot_token и chat_id (до этого заявки идут на почту и в `data/leads/leads.jsonl`). В Метрике завести цели-события lead, click_telegram, click_booking (Ник).
- FTP-секреты для запасного пути заведены Ником 23.10.2026.
- Хлебные крошки — только со второго уровня (решение Ника 23.10.2026); исключение — /semantics/ (двойная вложенность «Продукты → Сбор семантики»), `crumbsOk` в check.local.mjs.
- Переобход новых адресов: Search Console — по готовности; Яндекс Вебмастер пока не работает — новые адреса уходят в Яндекс через IndexNow при каждой выкладке.
- Переобход новых адресов в Яндекс Вебмастере и Search Console (Ник).
- 128 карточек каталога инструментов короче 250 слов по внутреннему счётчику сборки (страницы проходят проверку по `<main>`, но текст стоит дописать).
