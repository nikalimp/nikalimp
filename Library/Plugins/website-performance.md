---
name: Скорость и Core Web Vitals (website:performance)
title: Проверка скорости сайта и Core Web Vitals для ИИ-агента
description: Скилл для контроля PageSpeed 90+, LCP, CLS, веса JS-бандла, оптимизации картинок и локальных шрифтов в Next.js.
short: Контроль PageSpeed 90+, LCP, CLS, бандла и локальных шрифтов
category: Разработка и дизайн
kind: Скилл / плагин
install: /website-performance <проект>
worksWith: Claude Code, BB, Next.js, Tailwind CSS, Lighthouse
agents: frontend-dev, qa-editor
related: playwright-browser-mcp, anti-slop-design, site-health-monitor
---

Скилл `website:performance` следит за скоростью загрузки и метриками Core Web Vitals на мобильных и десктопных экранах. Цель по стандарту — **PageSpeed ≥ 90**, **LCP ≤ 2.5 с**, **CLS ≤ 0.1** и **INP ≤ 200 мс**.

## Зачем нужен этот плагин

Одна несжатая картинка на 2 МБ, лишняя библиотека анимаций или внешний шрифт с Google Fonts легко роняют мобильный PageSpeed ниже 70. Скилл находит тяжёлые куски ещё на этапе сборки, до выкладки в прод.

## Что проверяет скилл

1. **LCP первого экрана** — чистый HTML без ожидания клиентского JS, `fetchPriority="high"` на главной обложке, формат `webp` или `avif` весом до 150 КБ.
2. **Стабильность вёрстки (CLS)** — фиксированные `width`/`height` или `aspect-ratio`, локальные шрифты (`@fontsource` с `font-display: swap`), отсутствие сдвигов от баннеров.
3. **Вес JS и анимации** — клиентские компоненты только для интерактивных островов, `content-visibility: auto` для нижних секций, анимации только через `transform` и `opacity`.
4. **Аудит папки `out/`** — поиск раздутых JS-чанков и неиспользуемых медиафайлов.

## Инструкция по установке

1. Добавьте `performance/SKILL.md` в `.claude/plugins/website/skills/`.
2. Пересоберите и установите плагин:

```bash
bash .claude/plugins/package.sh website
bash .claude/plugins/install-bb.sh website
```

3. Запускайте `/website-performance <папка проекта>` перед релизом и при просадке скорости.

## Как проверить, что всё работает

Запустите скилл после `npm run build` на проекте Next.js. Агент покажет самые тяжёлые чанки и картинки и выдаст список правок по файлам.

## Частые вопросы

### Зачем локальные шрифты вместо Google Fonts?

В России запросы к серверам Google часто тормозят или нестабильны. Локальный шрифт грузится с того же домена без лишнего сетевого соединения.
