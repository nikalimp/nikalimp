"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Loader2, PartyPopper, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { accPost, type AccountProject, type AccountUser, type OnboardingSite } from "@/lib/account";
import { fireConfetti, originOf } from "@/lib/confetti";
import { cn } from "@/lib/utils";

export const SITE_TYPES = [
  "Личный сайт",
  "Корпоративный сайт / услуги",
  "Лендинг под продукт",
  "Интернет-магазин / каталог",
  "Веб-сервис / личный кабинет",
];

const FEATURES = [
  "Заявки и запись онлайн",
  "SEO и GEO под нейросети",
  "Каталог или калькулятор",
  "Личный кабинет клиента",
  "Интеграция с CRM и Telegram",
  "Блог и контент-завод",
];

const TERMS = ["Как можно скорее", "1⁠–⁠2 месяца", "Не срочно"];
const BUDGETS = ["до 150 000 ₽", "150 000 – 350 000 ₽", "от 350 000 ₽", "Пока не знаю"];

const input =
  "h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40";

type Props = {
  /** Внутри кабинета пользователь уже подтвердил контакт. */
  user?: Pick<AccountUser, "hasTelegram" | "loginEmail" | "tgUsername" | "tgName"> | null;
  /** Кабинет: что делать после отправки (вместо экрана с активацией). */
  onDone?: (data: OnboardingSite, projects?: AccountProject[]) => void;
  className?: string;
};

/** Бриф на новый сайт за 4 шага. Гость получает ссылку на бота: бот заводит кабинет по Telegram. */
export function BriefWizard({ user, onDone, className }: Props) {
  const [step, setStep] = useState(1);
  const [type, setType] = useState(SITE_TYPES[1]);
  const [sphere, setSphere] = useState("");
  const [features, setFeatures] = useState<string[]>([]);
  const [other, setOther] = useState("");
  const [term, setTerm] = useState("");
  const [budget, setBudget] = useState("");
  const [current, setCurrent] = useState("");
  const [examples, setExamples] = useState("");
  const [name, setName] = useState("");
  const [telegram, setTelegram] = useState("");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [link, setLink] = useState("");
  const [activated, setActivated] = useState(false);
  const submitRef = useRef<HTMLButtonElement>(null);
  const total = 4;

  function next() {
    setError("");
    if (step === 1 && !sphere.trim()) return setError("Укажите сферу бизнеса — так план будет точнее.");
    setStep((s) => Math.min(total, s + 1));
  }

  function toggle(f: string) {
    setFeatures((list) => (list.includes(f) ? list.filter((x) => x !== f) : [...list, f]));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (step < total) {
      next();
      return;
    }
    setError("");
    const tg = telegram.trim().replace(/^@/, "").replace(/^https?:\/\/t\.me\//, "");
    if (!user && !/^[A-Za-z0-9_]{5,32}$/.test(tg)) return setError("Укажите ник в Telegram, например @nikalimp. Через него откроем кабинет.");
    if (!consent) return setError("Поставьте галочку согласия на обработку данных.");
    setBusy(true);
    try {
      const body = { type, sphere: sphere.trim(), features, other: other.trim(), term, budget, current: current.trim(), examples: examples.trim(), name: name.trim(), telegram: tg, email: email.trim(), consent: true };
      const res = await accPost<{ ok: boolean; activated: boolean; link?: string; projects?: AccountProject[] }>("brief", body);
      fireConfetti(originOf(submitRef.current));
      if (onDone) {
        const extra = [other.trim(), term && `Сроки: ${term}.`, budget && `Бюджет: ${budget}.`].filter(Boolean).join(" ");
        onDone({ goal: "site", sphere: sphere.trim(), type, features, other: extra, site: "" }, res.projects);
        return;
      }
      setActivated(res.activated);
      setLink(res.link || "");
      setStep(total + 1);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (step > total) {
    return (
      <div className={cn("rounded-xl border bg-card p-6 text-center shadow-sm sm:p-8", className)}>
        <span className="pop-check mx-auto flex size-14 items-center justify-center rounded-full bg-brand-bg text-brand">
          <PartyPopper className="size-7" />
        </span>
        <div role="status">
          <h2 className="mt-4 text-2xl font-semibold tracking-tight">Бриф отправлен</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
            {activated
              ? `Пришлю план и смету ${user?.hasTelegram ? "в Telegram" : "на почту"} в течение рабочего дня.`
              : "Откройте бота и нажмите «Запустить». Бот создаст кабинет, где появятся план сайта, смета и мои сообщения."}
          </p>
        </div>
        <Button asChild size="lg" className="mt-6 w-full whitespace-normal sm:w-auto">
          {activated ? (
            <Link href="/cabinet/">Открыть кабинет</Link>
          ) : (
            <a href={link} target="_blank" rel="noopener">
              <Send /> Активировать кабинет в Telegram
            </a>
          )}
        </Button>
        {!activated && (
          <p className="mt-4 text-xs text-muted-foreground">
            Отвечу в Telegram в течение рабочего дня. Можно сразу{" "}
            <Link href="/cabinet/" className="underline underline-offset-2 hover:text-foreground">
              войти в кабинет по коду
            </Link>
            .
          </p>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className={cn("rounded-xl border bg-card p-6 shadow-sm sm:p-8", className)} noValidate>
      <div className="mb-3 flex items-center justify-between text-xs text-muted-foreground">
        <span className="font-medium text-foreground">Бриф на сайт</span>
        <span>
          Шаг {step} из {total}
        </span>
      </div>
      <div className="mb-6 h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-brand transition-all duration-300" style={{ width: `${(step / total) * 100}%` }} />
      </div>

      {step === 1 && (
        <fieldset className="space-y-4">
          <legend className="text-xl font-semibold tracking-tight">Какой сайт нужен?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {SITE_TYPES.map((t) => (
              <label key={t} className={cn("flex cursor-pointer items-center gap-2 rounded-lg border bg-background px-3 py-2.5 text-sm transition-colors", type === t ? "border-brand bg-brand-bg/40 font-medium" : "text-muted-foreground hover:text-foreground")}>
                <input type="radio" name="brief-type" checked={type === t} onChange={() => setType(t)} className="accent-brand" />
                {t}
              </label>
            ))}
          </div>
          <div className="space-y-1.5">
            <label htmlFor="brief-sphere" className="text-xs font-medium">
              Сфера бизнеса
            </label>
            <input id="brief-sphere" className={input} value={sphere} onChange={(e) => setSphere(e.target.value)} placeholder="Например: стоматология, B2B-производство, онлайн-школа" maxLength={200} />
          </div>
        </fieldset>
      )}

      {step === 2 && (
        <fieldset className="space-y-4">
          <legend className="text-xl font-semibold tracking-tight">Что сайт должен уметь?</legend>
          <p className="text-xs text-muted-foreground">Отметьте всё нужное. Можно пропустить.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <label key={f} className={cn("flex cursor-pointer items-center gap-2 rounded-lg border bg-background px-3 py-2.5 text-sm transition-colors", features.includes(f) ? "border-brand bg-brand-bg/40 font-medium" : "text-muted-foreground hover:text-foreground")}>
                <input type="checkbox" checked={features.includes(f)} onChange={() => toggle(f)} className="accent-brand" />
                {f}
              </label>
            ))}
          </div>
          <div className="space-y-1.5">
            <label htmlFor="brief-other" className="text-xs font-medium">
              Ещё что-то важное
            </label>
            <textarea id="brief-other" className={cn(input, "h-20 py-2")} value={other} onChange={(e) => setOther(e.target.value)} maxLength={500} placeholder="Например: перенести 200 товаров со старого сайта" />
          </div>
        </fieldset>
      )}

      {step === 3 && (
        <fieldset className="space-y-4">
          <legend className="text-xl font-semibold tracking-tight">Сроки и бюджет</legend>
          <div className="space-y-2">
            <span className="block text-xs font-medium">Когда нужен сайт</span>
            <div className="flex flex-wrap gap-2">
              {TERMS.map((t) => (
                <button key={t} type="button" onClick={() => setTerm(term === t ? "" : t)} className={cn("rounded-full border px-3 py-1.5 text-sm transition-colors", term === t ? "border-brand bg-brand-bg/40 font-medium" : "text-muted-foreground hover:text-foreground")} aria-pressed={term === t}>
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <span className="block text-xs font-medium">Бюджет</span>
            <div className="flex flex-wrap gap-2">
              {BUDGETS.map((b) => (
                <button key={b} type="button" onClick={() => setBudget(budget === b ? "" : b)} className={cn("rounded-full border px-3 py-1.5 text-sm transition-colors", budget === b ? "border-brand bg-brand-bg/40 font-medium" : "text-muted-foreground hover:text-foreground")} aria-pressed={budget === b}>
                  {b}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="brief-current" className="text-xs font-medium">
                Текущий сайт, если есть
              </label>
              <input id="brief-current" className={input} value={current} onChange={(e) => setCurrent(e.target.value)} placeholder="example.ru" maxLength={200} />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="brief-examples" className="text-xs font-medium">
                Сайты, которые нравятся
              </label>
              <input id="brief-examples" className={input} value={examples} onChange={(e) => setExamples(e.target.value)} placeholder="Ссылки через запятую" maxLength={500} />
            </div>
          </div>
        </fieldset>
      )}

      {step === 4 && (
        <fieldset className="space-y-4">
          <legend className="text-xl font-semibold tracking-tight">Куда прислать план и смету?</legend>
          {user ? (
            <div className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              <Send className="size-3.5 shrink-0 text-brand" />
              <span>
                {user.hasTelegram ? "Ответ придёт в Telegram" : "Ответ придёт на почту"}{": "}
                <strong className="break-all font-medium text-foreground">
                  {user.hasTelegram ? (user.tgUsername ? `@${user.tgUsername}` : user.tgName || "Telegram") : user.loginEmail}
                </strong>
              </span>
              <Check className="ml-auto size-3.5 text-emerald-600 dark:text-emerald-400" />
            </div>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="brief-tg" className="text-xs font-medium">
                    Ник в Telegram <span className="text-brand">*</span>
                  </label>
                  <input id="brief-tg" className={input} value={telegram} onChange={(e) => setTelegram(e.target.value)} placeholder="@username" autoComplete="off" required maxLength={40} />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="brief-name" className="text-xs font-medium">
                    Как к вам обращаться
                  </label>
                  <input id="brief-name" className={input} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} />
                </div>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="brief-email" className="text-xs font-medium">
                  Почта, если удобнее получить смету письмом
                </label>
                <input id="brief-email" type="email" className={input} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={120} />
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">По нику в Telegram откроем личный кабинет. В нём будут план, смета и наша переписка.</p>
            </>
          )}
          <label className="flex items-start gap-2 text-xs text-muted-foreground">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-brand" />
            <span>
              Соглашаюсь на{" "}
              <Link href="/consent/" target="_blank" className="text-foreground underline underline-offset-2 hover:text-brand">
                обработку персональных данных
              </Link>{" "}
              по{" "}
              <Link href="/privacy-policy/" target="_blank" className="text-foreground underline underline-offset-2 hover:text-brand">
                политике конфиденциальности
              </Link>
            </span>
          </label>
        </fieldset>
      )}

      {error && (
        <p className="shake-x mt-4 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}

      <div className="mt-6 flex items-center gap-2">
        {step > 1 && (
          <Button type="button" variant="ghost" disabled={busy} onClick={() => { setError(""); setStep((s) => s - 1); }}>
            <ArrowLeft /> Назад
          </Button>
        )}
        {step < total ? (
          <Button type="button" size="lg" className="ml-auto" onClick={next}>
            Дальше <ArrowRight />
          </Button>
        ) : (
          <Button ref={submitRef} type="submit" size="lg" className="ml-auto" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Send />} Отправить бриф
          </Button>
        )}
      </div>
    </form>
  );
}
