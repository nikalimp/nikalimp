import Link from "next/link";
import { ArrowRight, ChevronDown, Menu, User, X } from "lucide-react";
import { site } from "@/lib/site";
import { services } from "@/lib/services";
import { Container } from "./container";
import { Button } from "./ui/button";
import { SiteSearch } from "./site-search";
import { NavLink } from "./nav-link";
import { libraries, products, type Product } from "@/lib/products";

// Шапка — четыре пункта: Услуги ▾, Инструменты ▾ (продукты + библиотеки), Кейсы, Блог.
// «О нас», «Контакты» и переключатель темы — в подвале и мобильном меню (решение Ника 10.12.2026).
const navAfter = [
  { href: "/cases/", label: "Кейсы" },
  { href: "/blog/", label: "Блог" },
];

const mobileLinks = [
  { href: "/about/", label: "О нас" },
  { href: "/cases/", label: "Кейсы" },
  { href: "/blog/", label: "Блог" },
  { href: "/contacts/", label: "Контакты" },
];

const triggerCls = "inline-flex items-center gap-1 py-4 hover:text-foreground group-focus-within:text-foreground group-hover:text-foreground";
const panelCls = "invisible absolute left-1/2 top-full z-50 -translate-x-1/2 pt-1 translate-y-1.5 opacity-0 transition-[opacity,translate,visibility] duration-200 ease-out group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 motion-reduce:transition-none";

// Дропдаун на CSS (hover + focus-within): работает и без JavaScript.
function ServicesMenu() {
  return (
    <div className="group relative">
      <NavLink href="/services/" section className={triggerCls}>
        Услуги <ChevronDown className="size-3.5 transition-transform group-hover:rotate-180" />
      </NavLink>
      <div className={`${panelCls} w-[min(340px,90vw)]`}>
        <ul className="space-y-1 rounded-xl border bg-background p-3 shadow-lg">
          {services.map((s) => (
            <li key={s.slug}>
              <NavLink href={`/services/${s.slug}/`} className="group/p block rounded-md px-3 py-2 hover:bg-accent">
                <span className="block text-foreground group-[.nav-active]/p:text-brand">{s.title}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{s.short}</span>
              </NavLink>
            </li>
          ))}
          <li className="border-t pt-1">
            <NavLink href="/services/" className="flex items-center gap-1 rounded-md px-3 py-2 text-xs text-muted-foreground hover:bg-accent hover:text-foreground">
              Все услуги и этапы работы <ArrowRight className="size-3" />
            </NavLink>
          </li>
        </ul>
      </div>
    </div>
  );
}

function ToolLink({ p }: { p: Product }) {
  const Icon = p.icon;
  return (
    <NavLink href={p.href} section className="group/p flex items-center gap-2.5 rounded-md px-2.5 py-1.5 hover:bg-accent">
      <Icon className="size-4 shrink-0 text-muted-foreground group-hover/p:text-foreground group-[.nav-active]/p:text-brand" />
      <span className="text-foreground group-[.nav-active]/p:text-brand">{p.label}</span>
    </NavLink>
  );
}

// Мега-меню «Инструменты»: слева бесплатные продукты, справа библиотеки в две колонки
function ToolsMenu() {
  return (
    <div className="group relative">
      <NavLink href="/products/" section also={[...products, ...libraries].map((p) => p.href).concat("/libraries/")} className={triggerCls}>
        Инструменты <ChevronDown className="size-3.5 transition-transform group-hover:rotate-180" />
      </NavLink>
      <div className={`${panelCls} w-[min(720px,calc(100vw-2rem))]`}>
        <div className="grid grid-cols-[1fr_2fr] gap-4 rounded-xl border bg-background p-4 shadow-lg">
          <div>
            <p className="mb-1.5 px-2.5 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Бесплатные продукты</p>
            <ul>{products.map((p) => <li key={p.href}><ToolLink p={p} /></li>)}</ul>
            <NavLink href="/products/" className="mt-2 flex items-center gap-1 px-2.5 text-xs text-muted-foreground hover:text-foreground">
              Все продукты <ArrowRight className="size-3" />
            </NavLink>
          </div>
          <div className="border-l pl-4">
            <p className="mb-1.5 px-2.5 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Библиотеки</p>
            <ul className="grid grid-cols-2">{libraries.map((p) => <li key={p.href}><ToolLink p={p} /></li>)}</ul>
            <NavLink href="/libraries/" className="mt-2 flex items-center gap-1 px-2.5 text-xs text-muted-foreground hover:text-foreground">
              Все библиотеки <ArrowRight className="size-3" />
            </NavLink>
          </div>
        </div>
      </div>
    </div>
  );
}

// Бургер-меню для мобильных: <details> открывается без JavaScript, ссылки — обычные <a>.
function MobileMenu() {
  const group = (title: string, items: { href: string; label: string }[], all: { href: string; label: string }) => (
    <div className="border-b py-3">
      <p className="mb-1 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">{title}</p>
      <ul>
        {items.map((p) => <li key={p.href}><NavLink section href={p.href} className="block py-2 text-[15px]">{p.label}</NavLink></li>)}
        <li><NavLink href={all.href} className="block py-2 text-[15px] text-muted-foreground">{all.label}</NavLink></li>
      </ul>
    </div>
  );
  return (
    <details className="group/m md:hidden">
      <summary aria-label="Открыть меню" className="inline-flex size-9 cursor-pointer list-none items-center justify-center rounded-md hover:bg-accent [&::-webkit-details-marker]:hidden">
        <Menu className="size-5 group-open/m:hidden" />
        <X className="hidden size-5 group-open/m:block" />
      </summary>
      <div className="absolute inset-x-0 top-14 max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-b bg-background px-4 pb-6 pt-2 shadow-lg">
        <ul className="border-b py-3">
          {mobileLinks.map((n) => <li key={n.href}><NavLink section href={n.href} className="block py-2 text-[15px]">{n.label}</NavLink></li>)}
        </ul>
        {group("Услуги", services.map((s) => ({ href: `/services/${s.slug}/`, label: s.title })), { href: "/services/", label: "Все услуги" })}
        {group("Бесплатные продукты", products, { href: "/products/", label: "Все продукты" })}
        {group("Библиотеки", libraries, { href: "/libraries/", label: "Все библиотеки" })}
        <div className="mt-5 flex flex-col gap-2">
          <Button asChild size="lg"><a href={site.booking} target="_blank" rel="noopener">Обсудить проект (30 мин)</a></Button>
          <Button asChild size="lg" variant="outline"><a href={site.telegram} target="_blank" rel="noopener">Написать в Telegram</a></Button>
          <Button asChild size="lg" variant="secondary"><Link href="/account/"><User className="size-4" />Личный кабинет</Link></Button>
        </div>
      </div>
    </details>
  );
}

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur">
      <Container className="grid h-14 grid-cols-[1fr_auto] items-center gap-6 md:grid-cols-[1fr_auto_1fr]">
        <Link href="/" className="flex items-center gap-2 justify-self-start font-semibold tracking-tight">
          <img src="/avatar.webp" alt={site.person} width={28} height={28} className="size-7 shrink-0 rounded-full object-cover shadow-[0_1px_3px_rgb(0_0_0/0.18)]" />
          {site.name}
        </Link>
        <nav aria-label="Основное меню" className="hidden items-center justify-center gap-5 text-sm text-muted-foreground md:flex lg:gap-7">
          <ServicesMenu />
          <ToolsMenu />
          {navAfter.map((n) => (
            <NavLink key={n.href} href={n.href} section className="hover:text-foreground">{n.label}</NavLink>
          ))}
        </nav>
        <div className="flex items-center justify-end gap-1.5">
          <SiteSearch />
          <Link
            href="/account/"
            aria-label="Личный кабинет"
            className="inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <User className="size-4" />
            <span className="hidden xl:inline">Кабинет</span>
          </Link>
          <Button asChild size="sm" className="hidden md:inline-flex">
            <a href={site.booking} target="_blank" rel="noopener">Обсудить проект</a>
          </Button>
          <MobileMenu />
        </div>
      </Container>
    </header>
  );
}
