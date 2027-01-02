<?php
// Образец конфига личного кабинета /account/ (02.12.2026).
// На хостинге положить ВНЕ папки сайта: /var/www/u3672757/data/account/config.php (права 600).
// Этот файл в git содержит только пустой шаблон, без секретов.
return array(
  // Имя Telegram-бота без @ (для ссылки t.me/<бот>?start=login_<token>)
  'bot_username' => 'nikalimpbot',

  // Общий секрет между воркером бота и account.php?a=tg_confirm (сгенерировать: openssl rand -hex 24)
  'bot_secret' => '',

  // Адрес воркера @nikalimpbot и ID рабочей Telegram-группы команды для уведомлений и ИИ-ассистента
  'bot_worker_url' => 'https://telegram-notify-mcp.nikitaaalimpiev.workers.dev',
  'studio_group_chat_id' => '-1005848618342',

  // Отправитель одноразовых кодов через PHP mail().
  'auth_email_from' => 'noreply@nikalimp.ru',

  // Логины, которым клиент выдаёт доступ в инструкции на вкладке «Аналитика»
  'access' => array(
    'webmaster' => '', // логин Яндекс Вебмастера (например, nikalimp)
    'gsc' => '',       // почта Google Search Console (например, hello@nikalimp.ru)
    'bing' => '',      // почта аккаунта Microsoft в Bing Webmaster (пользователь с ролью «Только чтение»)
  ),

  // Google Календарь для записи на консультацию (api/booking.php): занятость через freeBusy,
  // событие с Google Meet и приглашение клиенту на почту. Ключи — node scripts/google-calendar-token.mjs.
  'google' => array(
    'client_id' => '',
    'client_secret' => '',
    'refresh_token' => '',
    'calendar_id' => 'primary',
    // Общий календарь студии и личные календари команды. Можно не заполнять, если на том же хостинге
    // лежит кабинет: booking.php возьмёт список из его studio-gcal.php.
    // 'studio_calendar_id' => '',
    // 'team' => array('Имя' => 'календарь@example.ru'),
  ),

  // Запасной путь, если google не заполнен: приватная iCal-ссылка (.ics). Повторяющиеся встречи не учитывает.
  'booking_ics_url' => '',

  // Нейросеть для краткого вывода по аудиту (OpenAI-совместимый /chat/completions).
  // Если key пустой — кабинет показывает блок «Исправьте в первую очередь» по правилам, без ИИ.
  // Для РФ без блокировок подходит YandexGPT Lite:
  //   url:   https://llm.api.cloud.yandex.net/v1
  //   auth:  Api-Key
  //   model: gpt://<folder_id>/yandexgpt-lite/latest
  // Через Cloudflare Worker / зарубежный прокси — Gemini 2.5 Flash:
  //   url:   https://generativelanguage.googleapis.com/v1beta/openai
  //   auth:  Bearer
  //   model: gemini-2.5-flash
  'llm' => array(
    'url' => 'https://llm.api.cloud.yandex.net/v1',
    'auth' => 'Api-Key',
    'key' => '',
    'model' => '',
  ),
);
