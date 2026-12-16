# Личный кабинет `/cabinet/`

Спецификация личного кабинета клиента на `nikalimp.ru` (версия MVP, 02.12.2026).

## Зачем нужен
- Повысить лидген сайта: вход через Telegram-бота даёт проверенный контакт сразу после регистрации, онбординг уточняет задачу, а кнопки «Заказать настройку» и «Разбор с экспертом» отправляют заявки в общий файл `leads.jsonl` (плагин NikitOS забирает их во вкладку «Заявки»).
- Показывать действующим клиентам результаты по SEO, коллекциям страниц, новостям и блогу из единого снимка данных.
- Дать клиентам бесплатные и квотируемые инструменты внутри кабинета: автоаудит, проверку готовности сайта к нейросетям и просмотр запросов из поисковой аналитики. Замер упоминаний в ответах нейросетей можно заказать в разделе «SEO-аудит».

## Адрес и индексация
- URL: `https://nikalimp.ru/cabinet/` (до 16.12.2026 — `/account/`, с него стоит 301 в `.htaccess`). Поддомен `cabinet.nikalimp.ru` относится к устаревшему личному дашборду Ника.
- Закрыт от индексации (`robots: { index: false, follow: false }`), не входит в `sitemap.xml`.

## Бэкенд и хранение данных (REG.RU, 152-ФЗ)
Данные лежат вне папки сайта, чтобы `rsync --delete` при выкладке их не трогал:
- `/var/www/u3672757/data/account/account.sqlite` — SQLite (users, logins, sessions, audits, orders, usage).
- `/var/www/u3672757/data/account/config.php` — конфиг с секретом бота, логинами для доступа и опциональным ключом LLM (шаблон: `.site/scripts/account-config.example.php`).
- `/var/www/u3672757/data/account/avatars/<id>.jpg` — квадратные аватарки 256×256.
- `/var/www/u3672757/data/account/snapshots/<id>.json` — снимок данных проекта клиента, который плагин NikitOS выгружает по SSH раз в сутки.

Клиентские разделы «Коллекции», «Новости» и «Контент-завод» открываются по списку `passport-access.json` в каталоге данных кабинета. Плановая синхронизация NikitOS формирует список из паспортов и поля `cabinetOwners`. Сайт сверяет ID пользователя, ID проекта и домен.

## Вход через Telegram-бота
1. При открытии `/cabinet/` фронтенд заранее вызывает `POST /api/account.php?a=login_start` и получает `token` + ссылку `https://t.me/<bot>?start=login_<token>`. На первом экране видна только кнопка «Войти через Telegram».
2. Пользователь нажимает «Войти через Telegram»: в новой вкладке открывается бот, а страница на сайте переключается на экран ввода 6-значного кода.
3. В боте пользователь нажимает «Запустить».
4. Воркер бота перехватывает `/start login_<token>` до проверки владельца, вызывает `POST https://nikalimp.ru/api/account.php?a=tg_confirm` с заголовком `X-Bot-Secret` и телом `{ token, tg_id, username, name }`, получает 6-значный `code` и отправляет его пользователю в Telegram.
5. На экране ввода кода пользователь вводит 6 цифр, ставит галочку согласия с Политикой и Согласием на обработку ПДн и нажимает «Авторизоваться» → `POST /api/account.php?a=login_verify` → ставится HttpOnly-cookie `nk_sess` на 90 дней. При первой регистрации пишется заявка `account-signup` в `leads.jsonl`.

## Формат снимка `snapshots/<user_id>.json`
```json
{
  "site": "example.ru",
  "updatedAt": "2026-12-02T03:00:00Z",
  "analytics": {
    "host": "example.ru",
    "fetchedAt": 1796180400000,
    "sources": [
      {
        "source": "yandex",
        "clicks": 1240,
        "impressions": 28400,
        "ctr": 0.0437,
        "position": 8.4,
        "prev": { "clicks": 980, "impressions": 23100, "ctr": 0.0424, "position": 9.1 },
        "daily": [{ "date": "2026-11-05", "clicks": 38, "impressions": 890 }],
        "queries": [{ "query": "пример запроса", "clicks": 120, "impressions": 1400, "position": 4.2 }]
      }
    ]
  },
  "collections": [
    {
      "name": "Каталог услуг",
      "pages": [{ "title": "Страница", "url": "/example/", "impressions": 420, "clicks": 34, "leads": 3 }]
    }
  ],
  "news": [
    { "date": "2026-12-05", "title": "Заголовок новости", "status": "scheduled", "channel": "Сайт + Telegram" }
  ],
  "blog": [
    { "date": "2026-12-03", "title": "Заголовок статьи", "url": "/blog/example/", "status": "published", "impressions": 540, "clicks": 41, "leads": 2 }
  ]
}
```
«Аналитика» показывает пример, пока данные не подключены. Клиентские разделы доступны после привязки паспорта. Они открываются и при пустом снимке.

При чтении SEO-снимка сайт приводит поля NikitOS `series` и `queries[].text` к формату интерфейса `daily` и `queries[].query`. Сохранённые снимки обоих форматов работают без пересчёта.

## Патч для воркера `@nikalimpbot` (`NikitOS/.bot/worker.js`)
В `processUpdate(upd, env, ctx)` сразу перед проверкой `isOwner(...)` добавить обработчик `/start login_<token>` (переменная окружения в Cloudflare Workers: `ACCOUNT_BOT_SECRET` — совпадает с `bot_secret` в `/var/www/u3672757/data/account/config.php`):

```js
const loginMatch = msg && msg.chat && msg.chat.type === "private" && typeof msg.text === "string"
  ? msg.text.trim().match(/^\/start\s+login_([a-f0-9]{24})$/)
  : null;
if (loginMatch && env.ACCOUNT_BOT_SECRET) {
  const r = await fetch("https://nikalimp.ru/api/account.php?a=tg_confirm", {
    method: "POST",
    headers: { "content-type": "application/json", "x-bot-secret": env.ACCOUNT_BOT_SECRET },
    body: JSON.stringify({
      token: loginMatch[1],
      tg_id: String(msg.from.id),
      username: msg.from.username || "",
      name: [msg.from.first_name, msg.from.last_name].filter(Boolean).join(" "),
    }),
  });
  const d = await r.json().catch(() => ({}));
  const reply = r.ok && d.code
    ? `Ваш код для входа в личный кабинет nikalimp.ru:\n\n<b>${d.code}</b>\n\nКод действует 10 минут. Никому его не передавайте.`
    : (d.error || "Не удалось подтвердить вход. Попробуйте ещё раз на сайте.");
  await tg(env, "sendMessage", { chat_id: msg.chat.id, text: reply, parse_mode: "HTML" });
  return;
}
```

## Коллекции и корзина

Каталог `public/collection-catalog.json` задаёт названия, примеры и теги. Теги совпадают с идентификаторами ниш в `Library/Sites/sites.json`. Тег `*` означает предложение для любой категории. Корзина сохраняется в SQLite по пользователю и проекту, в одной заявке могут быть позиции из нескольких проектов и услуги кабинета. Плагин NikitOS получает заявку с типом `account-cart` через существующий импорт журнала заявок.

После выполнения оператор меняет статус по номеру из заявки на хостинге. Команда завершает оставшиеся позиции заказа и ставит дату UTC. Для частичного выполнения указываются идентификатор проекта и идентификатор коллекции из каталога.

```sh
php /var/www/u3672757/data/www/nikalimp.ru/api/collection-orders.php complete <номер-заказа>
php /var/www/u3672757/data/www/nikalimp.ru/api/collection-orders.php complete <номер-заказа> <id-проекта> <id-коллекции>
```

## GEO-замеры

В проекте можно хранить до 100 вопросов. Типы: брендовый, тематический и собственный. Вопросы можно разделить по регионам. Импорт принимает дату замера и JSON до 100 строк. Для успешной строки обязательны запрос, модель, текст ответа и логические значения упоминания и рекомендации. Если бренд упомянут, требуется точная цитата из ответа. Ошибки сбора не участвуют в знаменателе. Доля ссылок рассчитывается по совпадению домена проекта, включая поддомены.

Генераторы FAQPage и Organization используют введённые поля и не требуют подключения LLM.

## Подстановка данных проекта

Форма сначала читает открытые метатеги главной через существующий PHP-сканер. Пользователь проверяет название, описание и категорию перед сохранением. Если страница недоступна, можно заполнить поля вручную.
