"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Globe, LayoutGrid, Loader2, SearchCheck, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { accPost, type AccountProject, type AccountUser, type OnboardingData } from "@/lib/account";
import { cn } from "@/lib/utils";
import { BriefWizard } from "@/components/brief-wizard";

const AUDIT_TARGETS = [
  "Лидген и заявки с сайта",
  "Онлайн-продажи",
  "Рост трафика из поиска и нейросетей",
  "Обновление и редизайн",
];

const SITE_TYPES = [
  "Корпоративный сайт / услуги",
  "Лендинг под продукт",
  "Интернет-магазин / каталог",
  "Веб-сервис / личный кабинет",
];

const SITE_FEATURES = [
  "SEO и GEO под нейросети",
  "Личный кабинет или калькулятор",
  "Интеграция с CRM и Telegram",
  "Блог и контент-завод",
  "Другое",
];

export function OnboardingView({
  user,
  requestedSite,
  onDone,
}: {
  user: AccountUser;
  requestedSite: string;
  onDone: (data: OnboardingData, projects?: AccountProject[]) => void;
}) {
  const [step, setStep] = useState<1 | 2>(requestedSite ? 2 : 1);
  const [goal, setGoal] = useState<"audit" | "site">("audit");

  // Поля ветки «Получить аудит»
  const [siteUrl, setSiteUrl] = useState(requestedSite);
  const [target, setTarget] = useState(AUDIT_TARGETS[0]);

  useEffect(() => {
    if (requestedSite) return;
    try {
      const pending = sessionStorage.getItem("nk_pending_site");
      if (pending) {
        setSiteUrl(pending);
        setGoal("audit");
        setStep(2);
      }
    } catch {}
  }, [requestedSite]);

  // Поля ветки «Создать сайт»
  const [sphere, setSphere] = useState("");
  const [siteType, setSiteType] = useState(SITE_TYPES[0]);
  const [feature, setFeature] = useState(SITE_FEATURES[0]);
  const [otherFeature, setOtherFeature] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (goal === "audit" && !siteUrl.trim()) {
      setError("Укажите адрес сайта, который нужно проверить.");
      return;
    }
    if (goal === "site" && !sphere.trim()) {
      setError("Укажите сферу вашего бизнеса.");
      return;
    }

    setBusy(true);
    try {
      const payload: Record<string, unknown> =
        goal === "audit"
          ? { goal: "audit", site: siteUrl.trim(), target }
          : {
              goal: "site",
              sphere: sphere.trim(),
              type: siteType,
              features: [feature],
              other: feature === "Другое" ? otherFeature.trim() : "",
            };
      const res = await accPost<{ ok: boolean; projects?: AccountProject[] }>("onboarding", payload);
      try {
        sessionStorage.removeItem("nk_pending_site");
      } catch {}
      const data: OnboardingData =
        goal === "audit"
          ? { goal: "audit", site: siteUrl.trim(), target }
          : {
              goal: "site",
              sphere: sphere.trim(),
              type: siteType,
              features: [feature],
              other: feature === "Другое" ? otherFeature.trim() : "",
              site: "",
            };
      onDone(data, res.projects);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-background p-4">
      <div className="w-full max-w-xl rounded-xl border bg-card p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex items-center justify-between text-xs text-muted-foreground">
          <span className="font-medium text-foreground">Настройка кабинета</span>
          <span>Шаг {step} из 2</span>
        </div>

        <div className="mb-6 h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-brand transition-all duration-200"
            style={{ width: step === 1 ? "50%" : "100%" }}
          />
        </div>

        {step === 2 && goal === "site" ? (
          <div>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" /> Назад к выбору
            </button>
            <BriefWizard user={user} onDone={onDone} className="border-0 p-0 shadow-none sm:p-0" />
          </div>
        ) : step === 1 ? (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">Добро пожаловать!</h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                В личном кабинете доступны SEO и GEO аналитика, бесплатный автоаудит сайта с историей проверок, сбор семантики и контент-план. Выберите, с чего начнём:
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setGoal("audit");
                  setStep(2);
                }}
                className={cn(
                  "group flex flex-col items-start gap-3 rounded-xl border bg-background p-5 text-left transition-colors hover:border-brand hover:bg-brand-bg/40",
                  goal === "audit" && "border-brand/60",
                )}
              >
                <span className="flex size-10 items-center justify-center rounded-lg bg-brand-bg text-brand">
                  <SearchCheck className="size-5" />
                </span>
                <div>
                  <p className="font-semibold">Получить аудит</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Проверим ваш сайт на ошибки SEO и готовность к нейросетям за 10 секунд.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setGoal("site");
                  setStep(2);
                }}
                className={cn(
                  "group flex flex-col items-start gap-3 rounded-xl border bg-background p-5 text-left transition-colors hover:border-brand hover:bg-brand-bg/40",
                  goal === "site" && "border-brand/60",
                )}
              >
                <span className="flex size-10 items-center justify-center rounded-lg bg-brand-bg text-brand">
                  <LayoutGrid className="size-5" />
                </span>
                <div>
                  <p className="font-semibold">Создать сайт</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Расскажите о задаче — подготовим план, оценку сроков и структуры.
                  </p>
                </div>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-5">
            <div>
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setError("");
                }}
                className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="size-3.5" /> Назад к выбору
              </button>
              <h2 className="text-xl font-semibold tracking-tight">
                {goal === "audit" ? "Какой сайт проверим?" : "Расскажите о будущем сайте"}
              </h2>
            </div>

            {goal === "audit" ? (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="ob-site" className="text-xs font-medium">
                    Ссылка на сайт
                  </label>
                  <div className="relative">
                    <Globe className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      id="ob-site"
                      type="text"
                      placeholder="https://example.ru"
                      value={siteUrl}
                      onChange={(e) => setSiteUrl(e.target.value)}
                      className="h-10 w-full rounded-md border bg-background pl-9 pr-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
                      autoFocus
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="block text-xs font-medium">Главная цель продвижения</span>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {AUDIT_TARGETS.map((item) => (
                      <label
                        key={item}
                        className={cn(
                          "flex cursor-pointer items-center gap-2 rounded-lg border bg-background px-3 py-2.5 text-xs transition-colors",
                          target === item ? "border-brand bg-brand-bg/40 font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        <input
                          type="radio"
                          name="audit-target"
                          value={item}
                          checked={target === item}
                          onChange={() => setTarget(item)}
                          className="accent-brand"
                        />
                        {item}
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="ob-sphere" className="text-xs font-medium">
                    Сфера бизнеса
                  </label>
                  <input
                    id="ob-sphere"
                    type="text"
                    placeholder="Например: стоматология, B2B-производство, онлайн-школа"
                    value={sphere}
                    onChange={(e) => setSphere(e.target.value)}
                    className="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
                    autoFocus
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="ob-type" className="text-xs font-medium">
                    Тип сайта
                  </label>
                  <select
                    id="ob-type"
                    value={siteType}
                    onChange={(e) => setSiteType(e.target.value)}
                    className="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
                  >
                    {SITE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <span className="block text-xs font-medium">Главный функционал</span>
                  <div className="grid gap-2">
                    {SITE_FEATURES.map((item) => (
                      <label
                        key={item}
                        className={cn(
                          "flex cursor-pointer items-center gap-2.5 rounded-lg border bg-background px-3 py-2 text-xs transition-colors",
                          feature === item ? "border-brand bg-brand-bg/40 font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        <input
                          type="radio"
                          name="site-feature"
                          value={item}
                          checked={feature === item}
                          onChange={() => setFeature(item)}
                          className="accent-brand"
                        />
                        {item}
                      </label>
                    ))}
                  </div>
                  {feature === "Другое" && (
                    <input
                      type="text"
                      placeholder="Опишите нужный функционал"
                      value={otherFeature}
                      onChange={(e) => setOtherFeature(e.target.value)}
                      className="mt-2 h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
                    />
                  )}
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              <Send className="size-3.5 shrink-0 text-brand" />
              <span>
                Контакт для связи уже подтверждён:{" "}
                <strong className="break-all font-medium text-foreground">
                  {user.hasTelegram ? (user.tgUsername ? `@${user.tgUsername}` : user.tgName || "Telegram") : user.loginEmail}
                </strong>
              </span>
              <Check className="ml-auto size-3.5 text-emerald-600 dark:text-emerald-400" />
            </div>

            {error && (
              <p className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400" role="alert">
                {error}
              </p>
            )}

            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
              {goal === "audit" ? "Перейти к аудиту" : "Отправить и открыть кабинет"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
