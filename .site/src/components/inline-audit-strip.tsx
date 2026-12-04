import { Sparkles } from "lucide-react";
import { HeroSiteForm } from "@/components/hero-site-form";
import { cn } from "@/lib/utils";

type InlineAuditStripProps = {
  eyebrow?: string;
  title?: string;
  text?: string;
  className?: string;
};

/** Компактная полоса захвата трафика из справочников и блога: переводит на бесплатный аудит сайта в ЛК. */
export function InlineAuditStrip({
  eyebrow = "Бесплатный аудит в личном кабинете",
  title = "Проверьте свой сайт на ошибки SEO и готовность к нейросетям",
  text = "За 10 секунд покажем скорость, индексацию, доступ для ChatGPT и Алисы AI и список приоритетных правок.",
  className,
}: InlineAuditStripProps) {
  return (
    <aside
      aria-label="Бесплатный аудит сайта"
      className={cn(
        "not-prose rounded-2xl border border-brand/35 bg-brand-bg/60 p-5 sm:p-6",
        className,
      )}
    >
      <p className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-brand">
        <Sparkles className="size-3.5" aria-hidden="true" />
        {eyebrow}
      </p>
      <p className="mt-1.5 text-lg font-semibold leading-snug tracking-tight sm:text-xl">{title}</p>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{text}</p>
      <HeroSiteForm
        animated={false}
        buttonLabel="Проверить сайт"
        placeholder="nikalimp.ru"
        className="mt-4 max-w-none"
      />
    </aside>
  );
}
