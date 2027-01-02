import { Sparkles } from "lucide-react";
import { HeroSiteForm } from "@/components/hero-site-form";
import { cn } from "@/lib/utils";

type InlineAuditStripProps = {
  eyebrow?: string;
  title?: string;
  text?: string;
  placeholder?: string;
  buttonLabel?: string;
  className?: string;
};

/** Компактная полоса захвата трафика из справочников и блога: переводит на бесплатный аудит сайта в ЛК. */
export function InlineAuditStrip({
  eyebrow = "Бесплатный аудит в\u00A0личном кабинете",
  title = "Проверьте свой сайт на\u00A0ошибки SEO и\u00A0готовность к\u00A0нейросетям",
  text = "За\u00A010\u00A0секунд покажем скорость, индексацию, доступ для\u00A0ChatGPT и\u00A0Алисы AI и\u00A0список приоритетных правок.",
  placeholder = "example.ru",
  buttonLabel = "Получить аудит",
  className,
}: InlineAuditStripProps) {
  return (
    <aside
      aria-label="Бесплатный аудит сайта"
      className={cn(
        "not-prose flex flex-col items-center rounded-2xl border border-brand/30 bg-brand-bg p-6 text-center sm:p-8",
        className,
      )}
    >
      <p className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-brand">
        <Sparkles className="size-3.5" aria-hidden="true" />
        {eyebrow}
      </p>
      <p className="mt-1.5 text-lg font-semibold leading-snug tracking-tight sm:text-xl">{title}</p>
      <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted-foreground">{text}</p>
      <HeroSiteForm
        compact
        animated={false}
        buttonLabel={buttonLabel}
        placeholder={placeholder}
        className="mt-5"
      />
    </aside>
  );
}
