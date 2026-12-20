import Link from "next/link";
import { BarChart3, Bot, Calendar, FileSpreadsheet, FolderKanban, SearchCheck, TrendingUp } from "lucide-react";

const SIDEBAR = [
  { icon: BarChart3, label: "Аналитика", active: true },
  { icon: SearchCheck, label: "Аудит сайта" },
  { icon: Bot, label: "GEO-экспресс" },
  { icon: FileSpreadsheet, label: "Семантика" },
  { icon: FolderKanban, label: "Коллекции" },
  { icon: Calendar, label: "Блог" },
];

const KPIS = [
  { label: "Клики · 28 дн", value: "2 310", delta: "+24%" },
  { label: "Показы · 28 дн", value: "56 200", delta: "+19%" },
  { label: "Ср. позиция", value: "6.4", delta: "↑ 1.8" },
  { label: "Аудит сайта", value: "92 / 100", delta: "SEO + GEO" },
];

/** Визуализация личного кабинета в Hero на главной: чистый HTML + SVG в токенах shadcn/ui, без JS. */
export function AccountPreview() {
  return (
    <div className="mx-auto mt-10 w-full max-w-5xl text-left">
      <Link
        href="/cabinet/"
        prefetch={false}
        aria-label="Открыть личный кабинет nikalimp.ru"
        className="group block overflow-hidden rounded-2xl border bg-card shadow-xl transition-colors hover:border-brand/50"
      >
        {/* Верхняя полоса окна */}
        <div className="flex items-center justify-between border-b bg-background/80 px-4 py-2.5">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="size-2.5 rounded-full bg-border" />
            <span className="size-2.5 rounded-full bg-border" />
            <span className="size-2.5 rounded-full bg-border" />
          </div>
          <span className="rounded-md border bg-muted/60 px-3 py-0.5 font-mono text-[11px] text-muted-foreground">
            nikalimp.ru/cabinet/
          </span>
          <span className="text-[11px] font-medium text-brand group-hover:underline">Открыть →</span>
        </div>

        {/* Тело кабинета */}
        <div className="grid md:grid-cols-[190px_1fr]">
          {/* Сайдбар */}
          <div className="hidden border-r bg-background/50 p-3 md:block">
            <p className="px-2 pb-2 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Кабинет клиента
            </p>
            <ul className="space-y-1">
              {SIDEBAR.map((item) => (
                <li
                  key={item.label}
                  className={
                    item.active
                      ? "flex items-center gap-2 rounded-md bg-accent px-2.5 py-1.5 text-xs font-medium text-foreground"
                      : "flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-muted-foreground"
                  }
                >
                  <item.icon className={item.active ? "size-3.5 text-brand" : "size-3.5 text-muted-foreground"} />
                  {item.label}
                </li>
              ))}
            </ul>
          </div>

          {/* Рабочая область */}
          <div className="space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg border bg-muted/50 p-0.5 text-[11px]">
                <span className="rounded-md bg-background px-2.5 py-1 font-medium text-foreground shadow-xs">Общее</span>
                <span className="px-2.5 py-1 text-muted-foreground">Вебмастер</span>
                <span className="px-2.5 py-1 text-muted-foreground">Search Console</span>
              </div>
              <span className="rounded-md border bg-brand-bg px-2 py-0.5 font-mono text-[11px] text-brand">
                Техника · SEO · GEO
              </span>
            </div>

            {/* 4 KPI карточки */}
            <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
              {KPIS.map((k) => (
                <div key={k.label} className="rounded-xl border bg-background p-3">
                  <p className="text-[11px] text-muted-foreground">{k.label}</p>
                  <div className="mt-1 flex items-baseline justify-between gap-1">
                    <span className="text-base font-semibold tabular-nums sm:text-lg">{k.value}</span>
                    <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                      <TrendingUp className="size-3" /> {k.delta}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Мини-график + разбор аудита */}
            <div className="grid gap-3 lg:grid-cols-[1.45fr_1fr]">
              <div className="rounded-xl border bg-background p-3.5">
                <div className="mb-2 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span className="font-medium text-foreground">Рост органики и переходов</span>
                  <span>28 дней</span>
                </div>
                <svg viewBox="0 0 360 74" preserveAspectRatio="none" className="h-16 w-full" aria-hidden="true">
                  <path
                    d="M0,74 L0,56 L45,51 L90,46 L135,48 L180,36 L225,31 L270,22 L315,15 L360,9 L360,74 Z"
                    fill="var(--brand)"
                    fillOpacity="0.14"
                  />
                  <path
                    d="M0,56 L45,51 L90,46 L135,48 L180,36 L225,31 L270,22 L315,15 L360,9"
                    fill="none"
                    stroke="var(--brand)"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              <div className="space-y-2 rounded-xl border bg-background p-3.5">
                <p className="text-[11px] font-medium text-foreground">Единый аудит сайта</p>
                {[
                  { label: "Техника и скорость", val: "96 / 100" },
                  { label: "SEO-индексация", val: "91 / 100" },
                  { label: "GEO (нейросети)", val: "89 / 100" },
                ].map((row) => (
                  <div key={row.label} className="flex items-center justify-between rounded-md bg-muted/50 px-2.5 py-1.5 text-[11px]">
                    <span className="text-muted-foreground">{row.label}</span>
                    <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">{row.val}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Link>
    </div>
  );
}
