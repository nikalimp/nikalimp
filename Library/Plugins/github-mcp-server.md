---
name: GitHub MCP Server
title: GitHub MCP Server: работа ИИ-агентов с PR, issues и Actions
description: Установка и настройка официального GitHub MCP Server для Claude Code, Cursor и BB: чтение диффов, создание Pull Request, проверка статусов CI и разбор ошибок сборки.
short: Официальный MCP-сервер GitHub для работы агентов с репозиториями, PR и логами Actions
category: Контент, выкладка и заявки
kind: MCP-сервер
install: npx -y @modelcontextprotocol/server-github
worksWith: Claude Code, Cursor, BB, GitHub Actions, Codex
agents: release-bot, frontend-dev, qa-editor
related: github-pr-plugin, deploy-kit-actions, spec-coding
---

Официальный GitHub MCP Server даёт ИИ-агенту прямой доступ к репозиториям через GitHub API: чтение файлов и веток, создание Pull Request, просмотр комментариев ревью, работу с задачами (Issues) и диагностику упавших проверок GitHub Actions.

## Зачем нужен этот MCP-сервер

Когда агент публикует изменения через Pull Request, ему нужно видеть статус проверок CI, читать логи ошибок сборки и отвечать на замечания в ревью. GitHub MCP Server заменяет ручное копирование логов и работает одинаково в любом MCP-совместимом клиенте.

## Основные возможности

- Поиск по коду, коммитам, веткам и истории изменений в репозиториях.
- Создание и обновление Pull Request, добавление ревью-комментариев.
- Чтение и закрытие Issues с фильтрацией по меткам и исполнителям.
- Проверка статусов GitHub Actions и анализ причин падения workflow.

## Инструкция по установке

1. Создайте Personal Access Token (Fine-grained PAT) в настройках GitHub с минимальными правами на нужные репозитории (`Contents: Read & Write`, `Pull requests: Read & Write`, `Actions: Read`).
2. Сохраните токен в переменную окружения `GITHUB_PERSONAL_ACCESS_TOKEN` (не храните токен в открытом коде репозитория).
3. Подключите сервер в конфиге вашего MCP-клиента:

```json
{
  "mcpServers": {
    "github": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-github"],
      "env": {
        "GITHUB_PERSONAL_ACCESS_TOKEN": "${GITHUB_PERSONAL_ACCESS_TOKEN}"
      }
    }
  }
}
```

4. Проверьте подключение простым запросом: попросите агента показать список открытых Pull Request в текущем репозитории.

## Частые ошибки

- Выдают классический токен с полным доступом ко всем репозиториям вместо Fine-grained PAT на конкретные проекты.
- Разрешают агенту прямой push в `main` вместо защиты ветки через Branch Protection Rules.

## Частые вопросы

### Нужен ли GitHub MCP, если уже установлен CLI `gh`?

Если агент работает в локальном терминале, `gh` часто достаточно. MCP-сервер незаменим в облачных сессиях, настольных приложениях и мультиагентных пайплайнах без доступа к локальному CLI.

### Безопасно ли давать агенту права на запись?

Ограничьте ветку `main` правилом «только через PR и зелёный CI». Тогда агент сможет создавать ветки и открывать PR, но не сможет сломать продакшен напрямую.
