---
name: Bing Webmaster и IndexNow
title: Bing Webmaster и IndexNow: индексация сайта для ChatGPT Search
description: Подключение Bing Webmaster API и скрипта IndexNow для автоматической отправки новых URL после выкладки и контроля индексации в Bing и ChatGPT Search.
short: Контроль индексации в Bing Webmaster и мгновенная отправка новых страниц через IndexNow
category: SEO, GEO и аналитика
kind: CLI-инструмент / API
install: node scripts/indexnow.mjs https://example.ru/new-page/
worksWith: Node.js, GitHub Actions, Bing Webmaster Tools, Яндекс, Next.js
agents: search-analyst, geo-auditor, release-bot
related: geo-audit-plugin, yandex-webmaster-mcp, google-search-console-mcp
---

Связка Bing Webmaster API и протокола IndexNow решает две задачи: отправляет новые и обновлённые страницы на индексацию сразу после выкладки сайта и собирает еженедельную статистику кликов, показов и ошибок обхода из Bing.

## Зачем это нужно сайту

ChatGPT Search использует индекс Bing как один из ключевых источников при поиске ответов в реальном времени. Если страница не попала в индекс Bing или отдаёт ошибку обхода, она почти не цитируется в ответах ChatGPT. IndexNow ускоряет переобход сразу в Bing и Яндексе за один HTTP-запрос.

## Что умеет инструмент

- Отправка списка изменённых URL (до 10 000 за запрос) на `https://api.indexnow.org/indexnow`.
- Автоматический запуск в GitHub Actions сразу после успешного деплоя сайта.
- Выгрузка метрик из Bing Webmaster API: число страниц в индексе, ошибки обхода, клики и топ-запросы.
- Проверка статуса подтверждения домена (`GetUserSites`) в еженедельном отчёте проекта.

## Инструкция по установке

1. Подтвердите сайт в [Bing Webmaster Tools](https://www.bing.com/webmasters) (быстрее всего — импортом из Google Search Console).
2. Выпустите API-ключ в **Settings → API Access** и сохраните его в секрет репозитория `BING_WEBMASTER_API_KEY`.
3. Сгенерируйте ключ IndexNow (32 hex-символа) и положите файл `<ключ>.txt` в папку `public/` вашего сайта.
4. Добавьте шаг отправки в пайплайн деплоя после публикации:

```bash
node scripts/indexnow.mjs --sitemap https://example.ru/sitemap.xml
```

## Частые ошибки

- Отправляют на IndexNow страницы с `noindex`, редиректы 301 или черновики — поисковик снижает доверие к уведомлениям.
- Забывают выложить текстовый файл ключа в корень домена, из-за чего `api.indexnow.org` возвращает `403 Forbidden`.

## Частые вопросы

### Нужно ли отправлять URL отдельно в Яндекс и отдельно в Bing?

Протокол IndexNow общий: уведомление на `api.indexnow.org` распределяется между участвующими поисковиками. Для надёжности скрипт может дублировать запрос на `yandex.com/indexnow`.

### Как быстро появляются данные в Bing Webmaster?

Первые данные по обходу и ошибкам появляются через 24–48 часов после добавления `sitemap.xml` и первой отправки IndexNow.
