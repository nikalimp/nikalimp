import { ArrowUpRight, Globe, Server, ShieldCheck } from "lucide-react";

const REF = "rlink=reflink-32562563";

const LINKS = {
  domain: `https://www.reg.ru/domain/new/?${REF}`,
  hosting: `https://www.reg.ru/hosting/?${REF}`,
  vps: `https://www.reg.ru/vps/?${REF}`,
  home: `https://www.reg.ru/?${REF}`,
};

/**
 * Партнёрский баннер REG.RU для страниц /tools/reg-ru/ и /tools/reg-ru-khosting/.
 * Все ссылки помечены rel="sponsored nofollow noopener" и содержат ?rlink=reflink-32562563.
 */
export function RegruBanner({ variant = "domain" }: { variant?: "domain" | "hosting" }) {
  const isHosting = variant === "hosting";
  const primaryHref = isHosting ? LINKS.hosting : LINKS.domain;
  const primaryLabel = isHosting ? "Выбрать хостинг в Рег.ру" : "Подобрать домен в Рег.ру";
  const secondaryHref = isHosting ? LINKS.domain : LINKS.hosting;
  const secondaryLabel = isHosting ? "Зарегистрировать домен" : "Выбрать хостинг";

  return (
    <aside
      aria-label="Партнёрское предложение Рег.ру"
      className="not-prose mb-10 overflow-hidden rounded-2xl border border-brand/40 bg-brand-bg p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-brand">
          <Globe className="size-3.5" />
          Рег.ру · Домены и хостинг
        </span>
        <span className="rounded-full border border-border bg-background/80 px-2.5 py-0.5 text-[11px] text-muted-foreground">
          Партнёрская ссылка
        </span>
      </div>

      <h2 className="mt-3 text-xl font-semibold tracking-tight sm:text-2xl">
        {isHosting ? "Запустите сайт на хостинге Рег.ру" : "Зарегистрируйте домен и хостинг в Рег.ру"}
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        {isHosting
          ? "Виртуальный хостинг с панелью ispmanager, бесплатным SSL и оплатой в рублях. Сам сайт nikalimp.ru работает на хостинге Рег.ру."
          : "Домены .ru и .рф, виртуальный хостинг, VPS и бесплатный SSL в одном аккаунте с оплатой в рублях. Сайт nikalimp.ru тоже работает на Рег.ру."}
      </p>

      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-muted-foreground">
        <li className="inline-flex items-center gap-1.5">
          <ShieldCheck className="size-3.5 text-brand" />
          Бесплатный SSL и защита от DDoS
        </li>
        <li className="inline-flex items-center gap-1.5">
          <Server className="size-3.5 text-brand" />
          Оплата картами РФ и по счёту для юрлиц
        </li>
      </ul>

      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        <a
          href={primaryHref}
          target="_blank"
          rel="sponsored nofollow noopener"
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
        >
          {primaryLabel}
          <ArrowUpRight className="size-4" />
        </a>
        <a
          href={secondaryHref}
          target="_blank"
          rel="sponsored nofollow noopener"
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border bg-background px-4 text-sm font-medium transition-colors hover:bg-accent"
        >
          {secondaryLabel}
          <ArrowUpRight className="size-3.5 text-muted-foreground" />
        </a>
        <a
          href={LINKS.vps}
          target="_blank"
          rel="sponsored nofollow noopener"
          className="inline-flex h-10 items-center justify-center gap-1 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          VPS и облако
          <ArrowUpRight className="size-3.5" />
        </a>
      </div>
    </aside>
  );
}
