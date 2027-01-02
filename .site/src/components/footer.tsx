import { AnalyticsConsent } from "./analytics-consent";
import { site } from "@/lib/site";
import { services } from "@/lib/services";
import { Container } from "./container";
import { NavLink } from "./nav-link";
import { ThemeToggle } from "./theme-toggle";
import { SocialGlyph, type SocialIcon } from "./social-icons";
import { cabinetProducts, libraries, openTools } from "@/lib/products";

// Значок для каждой соцсети; у Behance нет glyph — показываем буквы
const glyph: Record<string, SocialIcon | undefined> = {
  YouTube: "youtube",
  "Instagram*": "instagram",
  "Telegram-канал": "telegram",
  TikTok: "tiktok",
  LinkedIn: "linkedin",
};

const company = [
  { href: "/about/", label: "О нас" },
  { href: "/cases/", label: "Кейсы" },
  { href: "/services/#process", label: "Этапы работы" },
  { href: "/methodology/", label: "Методика замеров" },
  { href: "/blog/", label: "Блог", section: true },
  { href: "/digest/", label: "Новости", section: true },
  { href: "/partners/", label: "Партнёрская программа" },
  { href: "/contacts/", label: "Контакты и реквизиты" },
];

const head = "mb-3 font-mono text-[11px] uppercase tracking-wider text-muted-foreground";
// Подписи — строго в одну строку: длинные обрезаются многоточием, полный текст — в title
const link = "block truncate text-foreground/80 hover:text-foreground";
const sub = "mb-2 mt-5 truncate text-xs text-muted-foreground";

// Подвал — карта сайта: четыре группы ссылок, контакты, соцсети значками (решение Ника 10.12.2026)
export function Footer() {
  return (
    <footer className="border-t py-12 text-sm">
      <Container className="grid gap-10">
        <div className="flex flex-col gap-5 border-b pb-8 md:flex-row md:items-end md:justify-between">
          <div>
          <p className="font-semibold">{site.name}</p>
          <p className="mt-2 text-muted-foreground">AEO, GEO, SEO, сайты и веб-сервисы</p>
          <p className="mt-4"><a href={site.telegram} target="_blank" rel="noopener" className="font-medium text-foreground underline underline-offset-4">Написать в Telegram</a></p>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-muted-foreground">
            <li><a href={`mailto:${site.email}`} className="hover:text-foreground">{site.email}</a></li>
            <li><a href={`tel:${site.phoneHref}`} className="hover:text-foreground">{site.phone}</a></li>
          </ul>
          </div>
          <div className="flex flex-col items-start gap-2 md:items-end">
            <a
              href={`https://www.google.com/preferences/favorites?q=${new URL(site.url).hostname}`}
              aria-label="Добавить в избранное Google"
              className="block w-[226.5px] max-w-full rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
            >
              <img src="/badges/google-favorites-light.png" alt="" width={453} height={110} loading="lazy" className="h-auto w-full dark:hidden" />
              <img src="/badges/google-favorites-dark.png" alt="" width={453} height={110} loading="lazy" className="hidden h-auto w-full dark:block" />
            </a>
            <ul className="-ml-2 flex flex-wrap gap-1 md:ml-0" aria-label="Соцсети">
              {site.socials.map((s) => {
                const g = glyph[s.label];
                return (
                  <li key={s.href}>
                    <a href={s.href} target="_blank" rel="noopener me" aria-label={s.label} title={s.label} className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground">
                      {g ? <SocialGlyph name={g} /> : <span className="text-xs font-bold leading-none">Bē</span>}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
        <nav aria-label="Карта сайта" className="grid grid-cols-2 gap-8 lg:grid-cols-4">
          <div>
            <p className={head}><NavLink href="/services/" className="hover:text-foreground">Услуги</NavLink></p>
            <ul className="space-y-1.5">
              {services.map((s) => <li key={s.slug}><NavLink href={`/services/${s.slug}/`} title={s.title} className={link}>{s.title}</NavLink></li>)}
            </ul>
          </div>
          <div>
            <p className={head}><NavLink href="/products/" className="hover:text-foreground">Продукты</NavLink></p>
            <ul className="space-y-1.5">
              {cabinetProducts.map((p) => <li key={p.href}><NavLink href={p.href} title={p.title} className={link}>{p.label}</NavLink></li>)}
            </ul>
            <p className={sub}>Без регистрации</p>
            <ul className="space-y-1.5">
              {openTools.map((p) => <li key={p.href}><NavLink section href={p.href} title={p.title} className={link}>{p.label}</NavLink></li>)}
            </ul>
          </div>
          <div>
            <p className={head}><NavLink href="/libraries/" className="hover:text-foreground">Библиотеки</NavLink></p>
            <ul className="space-y-1.5">
              {libraries.map((p) => <li key={p.href}><NavLink section href={p.href} title={p.title} className={link}>{p.label}</NavLink></li>)}
            </ul>
          </div>
          <div>
            <p className={head}>Компания</p>
            <ul className="space-y-1.5">
              {company.map((c) => <li key={c.href}><NavLink section={c.section} href={c.href} title={c.label} className={link}>{c.label}</NavLink></li>)}
            </ul>
          </div>
        </nav>
      </Container>
      <Container className="mt-10 flex flex-col gap-3 border-t pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p>© {site.person} · самозанятый, ИНН {site.legal.inn}</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <NavLink href="/privacy-policy/" className="hover:text-foreground">Политика конфиденциальности и файлы cookie</NavLink>
          <NavLink href="/terms/" className="hover:text-foreground">Соглашение</NavLink>
          <AnalyticsConsent />
          <ThemeToggle />
        </div>
      </Container>
      <Container className="mt-5 text-center text-xs text-muted-foreground">
        <p>{site.metaNote}</p>
      </Container>
    </footer>
  );
}
