import Link from "next/link";
import { ArrowRight, Lock, Sparkles } from "lucide-react";
import { HeroSiteForm } from "@/components/hero-site-form";
import { Button } from "@/components/ui/button";
import type { Mode } from "@/lib/audit";

const labels: Record<Mode, { title: string; desc: string }> = {
  site: {
    title: "Технический аудит сайта переехал в личный кабинет",
    desc: "Теперь проверка скорости, HTTPS, SEO и готовности к нейросетям работает как единый аудит в кабинете: с историей проверок, приоритетными правками и PDF-отчётом.",
  },
  seo: {
    title: "SEO-аудит сайта теперь доступен в личном кабинете",
    desc: "Проверяем индексацию, заголовки, разметку Schema.org, технику и готовность к нейросетям в одном отчёте. Войти можно через Telegram или по почте.",
  },
  geo: {
    title: "Бесплатная GEO-проверка переехала в личный кабинет",
    desc: "В кабинете работает единый аудит сайта (Техника + SEO + GEO): проверка доступа AI-ботов, llms.txt, разметки и список приоритетных правок с сохранением истории.",
  },
};

export function AuditAccountGate({ mode }: { mode: Mode }) {
  const copy = labels[mode];
  return (
    <div className="rounded-2xl border border-brand/30 bg-card p-6 text-center shadow-sm sm:p-10">
      <div className="inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand-bg px-3 py-1 text-xs font-medium text-brand">
        <Sparkles className="size-3.5" />
        Бесплатно в личном кабинете
      </div>
      <h2 className="mx-auto mt-4 max-w-xl text-2xl font-semibold tracking-tight sm:text-3xl">
        {copy.title}
      </h2>
      <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
        {copy.desc}
      </p>
      <HeroSiteForm
        animated={false}
        buttonLabel="Проверить в кабинете"
        placeholder="nikalimp.ru"
        className="mx-auto mt-6"
      />
      <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <Lock className="size-3.5 text-brand" />
          Вход по одноразовому коду через Telegram или почту
        </span>
        <Button asChild variant="link" size="sm" className="h-auto p-0 text-xs">
          <a href="https://cabinet.nikalimp.ru/#audit">
            Открыть личный кабинет <ArrowRight className="size-3.5" />
          </a>
        </Button>
      </div>
    </div>
  );
}
