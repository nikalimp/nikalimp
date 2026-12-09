// Единый источник правды о сайте. Контакты — заполнить перед публикацией.
export const site = {
  url: "https://nikalimp.ru",
  name: "NikAlimp",
  person: "Никита Алимпиев",
  title: "NikAlimp — персональные и корпоративные сайты с GEO",
  tagline: "Создание персональных и корпоративных сайтов",
  description:
    "Создание персональных и корпоративных сайтов с продвижением в ответах ChatGPT, Perplexity, Claude, Алисы и GigaChat: индивидуальный дизайн, личный кабинет, админка, SEO, GEO и AEO.",
  telegram: "https://t.me/nikitaaalimpiev",
  booking: "https://calendar.notion.so/meet/nikitaaalimpiev/30min", // запись на 30-минутную консультацию в Zoom
  email: "nikitaaalimpiev@gmail.com",
  phone: "+7 (909) 019-97-80",
  phoneHref: "+79090199780",
  legal: { name: "Алимпиев Никита", status: "самозанятый, плательщик налога на профессиональный доход", inn: "667109362983" },
  socials: [
    { label: "YouTube", href: "https://www.youtube.com/@nikalimp" },
    { label: "Instagram*", href: "https://www.instagram.com/nikita.alimpiev" },
    { label: "Telegram-канал", href: "https://t.me/nikitaalimpiev" },
    { label: "TikTok", href: "https://www.tiktok.com/@nikita.alimpiev" },
    { label: "LinkedIn", href: "https://www.linkedin.com/in/nikalimp" },
    { label: "Behance", href: "https://www.behance.net/nikitaalimpiev" },
  ],
  metaNote: "*Meta Platforms Inc. запрещена на территории РФ",
  sameAs: [
    "https://www.youtube.com/@nikalimp",
    "https://www.instagram.com/nikita.alimpiev",
    "https://t.me/nikitaalimpiev",
    "https://www.tiktok.com/@nikita.alimpiev",
    "https://www.linkedin.com/in/nikalimp",
    "https://www.behance.net/nikitaalimpiev",
  ],
  since: 2019,
  metrikaId: 113548506,
  // Ключ Google PageSpeed Insights для бесплатных аудитов: браузерный, ограничен доменом nikalimp.ru и API PageSpeed в Google Cloud.
  // Не в git: секрет репозитория BUILD_ENV, строка NEXT_PUBLIC_PSI_KEY=… (deploy-kit кладёт её в .env.production.local). Пусто — общий лимит Google.
  psiKey: process.env.NEXT_PUBLIC_PSI_KEY || "",
};
