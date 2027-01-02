import { Blocks, Layers, Palette, Sparkles, Type, type LucideIcon } from "lucide-react";
import { HeroSiteForm } from "./hero-site-form";

// Лид-магнит справочников: бесплатный аудит сайта с регистрацией в кабинете, заголовок — под тему страницы.
export type MagnetKind = "styles" | "style-concept" | "font-pair" | "founder" | "design-system" | "ui-library";

const MAGNETS: Record<MagnetKind, { icon: LucideIcon; title: (name: string) => string; text: string }> = {
  styles: { icon: Palette, title: () => "Дизайн нравится людям. А что видят поиск и нейросети?", text: "Проверьте свой сайт: скорость, структуру текста, разметку и доступ для ChatGPT и Алисы AI." },
  "style-concept": { icon: Sparkles, title: (n) => `Задумали сайт в стиле «${n}»? Начните с аудита текущего`, text: "Покажем, что на вашем сайте стоит сохранить при редизайне, а что мешает поиску и нейросетям." },
  "font-pair": { icon: Type, title: (n) => `Меняете шрифт на ${n}? Проверьте скорость сайта`, text: "Шрифты влияют на скорость загрузки. Аудит покажет, что тормозит страницы и что исправить сначала." },
  "design-system": { icon: Layers, title: (n) => `Собираете сайт на ${n}? Проверьте, как его видят роботы`, text: "Аудит покажет, есть ли текст в HTML, хватает ли разметки и быстро ли открываются страницы." },
  "ui-library": { icon: Blocks, title: (n) => `Ставите ${n}? Проверьте, не стал ли сайт тяжелее`, text: "Анимации и готовые блоки часто замедляют страницы. Аудит покажет скорость, ошибки и порядок правок." },
  founder: { icon: Sparkles, title: () => "Это ваш проект? Проверьте его сайт", text: "Посмотрите, как сайт видят Яндекс, Google и нейросети. Список правок сохранится в личном кабинете." },
};

export function LeadMagnet({ kind, name = "", url, className = "" }: { kind: MagnetKind; name?: string; url?: string; className?: string }) {
  const m = MAGNETS[kind];
  const host = url?.replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, "");
  const Icon = m.icon;
  return (
    <aside className={`not-prose flex flex-col items-center rounded-2xl border border-brand/30 bg-brand-bg p-6 text-center sm:p-8 ${className}`} aria-label="Бесплатный аудит сайта">
      <span className="inline-flex size-11 items-center justify-center rounded-xl bg-background text-brand shadow-sm"><Icon className="size-5" aria-hidden="true" /></span>
      <p className="mt-4 font-mono text-[11px] uppercase tracking-wider text-brand">Бесплатно в личном кабинете</p>
      <p className="mt-1 max-w-xl text-lg font-semibold leading-snug text-balance">{m.title(name)}</p>
      <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">{m.text}</p>
      <HeroSiteForm compact animated={false} defaultValue={host} buttonLabel="Получить аудит" className="mt-5" />
    </aside>
  );
}
