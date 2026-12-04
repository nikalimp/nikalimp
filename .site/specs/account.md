# Личный кабинет `/account/`

Спецификация личного кабинета клиента на `nikalimp.ru` (версия MVP, 02.12.2026).

## Зачем нужен
- Повысить лидген сайта: вход через Telegram-бота даёт проверенный контакт сразу после регистрации, онбординг уточняет задачу, а кнопки «Заказать настройку» и «Разбор с экспертом» отправляют заявки в общий файл `leads.jsonl` (плагин NikitOS забирает их во вкладку «Заявки»).
- Показывать действующим клиентам результаты по SEO, коллекциям страниц, новостям и блогу из единого снимка данных.
- Дать клиентам бесплатные и квотируемые инструменты внутри кабинета: автоаудит с историей, GEO-экспресс, сбор семантики (Wordstat).

## Адрес и индексация
- URL: `https://nikalimp.ru/account/`. Поддомен `cabinet.nikalimp.ru` относится к устаревшему личному дашборду Ника.
- Закрыт от индексации (`robots: { index: false, follow: false }`), не входит в `sitemap.xml`.

## Бэкенд и хранение данных (REG.RU, 152-ФЗ)
Данные лежат вне папки сайта, чтобы `rsync --delete` при выкладке их не трогал:
- `/var/www/u3672757/data/account/account.sqlite` — SQLite (users, logins, sessions, audits, orders, usage).
- `/var/www/u3672757/data/account/config.php` — конфиг с секретом бота, логинами для доступа и опциональным ключом LLM (шаблон: `.site/scripts/account-config.example.php`).
- `/var/www/u3672757/data/account/avatars/<id>.jpg` — квадратные аватарки 256×256.
- `/var/www/u3672757/data/account/snapshots/<id>.json` — снимок данных проекта клиента, который плагин NikitOS выгружает по SSH раз в сутки.

## Вход через Telegram-бота
1. Пользователь ставит галочку согласия с Политикой и Согласием на обработку ПДн и нажимает «Войти через Telegram».
2. Фронтенд вызывает `POST /api/account.php?a=login_start` и получает `token` + ссылку `https://t.me/<bot>?start=login_<token>`.
3. Пользователь открывает бота и нажимает «Запустить».
4. Воркер бота перехватывает `/start login_<token>` до проверки владельца, вызывает `POST https://nikalimp.ru/api/account.php?a=tg_confirm` с заголовком `X-Bot-Secret` и телом `{ token, tg_id, username, name }`, получает 6-значный `code` и отправляет его пользователю в Telegram.
5. Пользователь вводит 6-значный код на сайте → `POST /api/account.php?a=login_verify` → ставится HttpOnly-cookie `nk_sess` на 90 дней. При первой регистрации пишется заявка `account-signup` в `leads.jsonl`.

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
Если снимка для пользователя ещё нет, вкладки «Аналитика», «Коллекции», «Новости» и «Блог» показывают приглушённый демо-пример на реальных разделах `nikalimp.ru` с меткой «Пример» и кнопкой «Заказать настройку».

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
