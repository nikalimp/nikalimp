---
title: Как открыть сайт для ботов ChatGPT, Алисы и Perplexity в robots.txt
description: Готовый список User-Agent для AI-ботов и проверка доступа в robots.txt и на уровне хостинга или CDN, чтобы нейросети цитировали ваш сайт.
short: Проверьте robots.txt и настройки CDN по готовому списку из 10 ботов, чтобы не блокировать ChatGPT, Perplexity, Claude и Алису AI.
category: GEO и нейросети
time: 5 минут
level: Базовый
tools: robots.txt, Cloudflare, curl
offer: geo
date: 2026-12-25
related: llms-txt-in-10-minutes, bing-webmaster-and-indexnow-for-chatgpt, brand-check-in-ai
---

Откройте файл `https://ваш-сайт.ru/robots.txt` и проверьте, не запрещён ли обход для поисковых ботов нейросетей. Даже одна лишняя строка `Disallow: /` или жёсткая защита от ботов на уровне CDN полностью убирает сайт из ответов ChatGPT, Perplexity и Claude.

## Какие боты отвечают за цитирование

У нейросетей есть два типа роботов: одни собирают данные для обучения моделей, другие сканируют сайт в реальном времени для поиска и ссылок в ответе. Если вы хотите получать трафик из ИИ, поисковые боты обязательно должны получать код ответа `HTTP 200`.

| Бот (User-Agent) | Сервис | Зачем открывать |
| --- | --- | --- |
| `OAI-SearchBot` | ChatGPT Search | Индексация страниц для ссылок в ответах ChatGPT |
| `ChatGPT-User` | ChatGPT (по запросу) | Чтение страницы, когда пользователь просит открыть ссылку |
| `GPTBot` | OpenAI | Общий обход контента OpenAI |
| `PerplexityBot` | Perplexity | Поиск и цитирование источников в Perplexity |
| `ClaudeBot`, `Claude-SearchBot` | Claude | Поиск и ссылки в ответах Claude |
| `YandexBot`, `YandexAdditional` | Яндекс и Алиса AI | Основа выдачи Яндекса и Алисы AI |
| `Google-Extended` | Google Gemini | Использование контента в ответах Gemini |

## Пошаговая инструкция

1. Откройте `https://ваш-сайт.ru/robots.txt` в браузере.
2. Убедитесь, что для нужных ботов нет директивы `Disallow: /`, а закрыты только служебные разделы (кабинет, админка, корзина, поиск по сайту).
3. Добавьте явные правила разрешения и ссылку на карту сайта:

```txt
User-agent: OAI-SearchBot
Allow: /
Disallow: /admin/

User-agent: PerplexityBot
Allow: /
Disallow: /admin/

Sitemap: https://ваш-сайт.ru/sitemap.xml
```

4. Проверьте реальный ответ сервера через терминал, чтобы исключить блокировку на стороне Cloudflare, Nginx или хостинга:

```bash
curl -I -A "OAI-SearchBot" https://ваш-сайт.ru/
```

5. Если сервер возвращает `403 Forbidden` или страницу с капчей, отключите правило «Block AI bots» в панели CDN или добавьте поисковых AI-ботов в белый список WAF.

## Частые вопросы

### Можно ли закрыть обучение моделей, но оставить поиск в ChatGPT?

Да. Закройте `GPTBot`, но оставьте открытыми `OAI-SearchBot` и `ChatGPT-User`. Тогда сайт сохранит шансы попасть в ссылки ChatGPT Search.

### Нужно ли проверять заголовки X-Robots-Tag?

Да. Иногда `robots.txt` открыт, но сервер отдаёт HTTP-заголовок `X-Robots-Tag: noindex`. Команда `curl -I` сразу покажет его в ответе.

### Влияет ли закрытый JavaScript на AI-ботов?

Большинство AI-краулеров не запускают тяжёлый JavaScript. Основной текст, цены, контакты и FAQ должны присутствовать в исходном HTML ответа сервера.
