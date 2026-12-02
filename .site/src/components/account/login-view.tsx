"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, BarChart3, CheckCircle2, ExternalLink, KeyRound, Loader2, SearchCheck, Send, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { accPost, type AccountUser } from "@/lib/account";

const FEATURES = [
  { icon: BarChart3, title: "SEO и GEO аналитика", text: "Показы, клики, позиции и запросы из Вебмастера и Search Console." },
  { icon: SearchCheck, title: "Аудиты с историей", text: "Автоматическая проверка сайта, приоритеты правок и повторные замеры." },
  { icon: Sparkles, title: "Инструменты внутри", text: "GEO-экспресс для нейросетей и сбор семантики из Вордстата." },
];

export function LoginView({ bot, onLogin }: { bot: string; onLogin: (user: AccountUser) => void }) {
  const [consent, setConsent] = useState(false);
  const [step, setStep] = useState<"start" | "code">("start");
  const [token, setToken] = useState("");
  const [link, setLink] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function startLogin() {
    if (!consent) {
      setError("Поставьте галочку согласия на обработку персональных данных.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await accPost<{ token: string; link: string }>("login_start", { consent: true });
      setToken(res.token);
      setLink(res.link);
      setStep("code");
      window.open(res.link, "_blank", "noopener,noreferrer");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    const digits = code.replace(/\D/g, "");
    if (digits.length !== 6) {
      setError("Введите 6 цифр из сообщения бота.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await accPost<{ user: AccountUser }>("login_verify", { token, code: digits });
      onLogin(res.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-4xl gap-8 py-10 md:grid-cols-[1.1fr_1fr] md:items-center md:py-16">
      <div className="space-y-5">
        <div className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
          <CheckCircle2 className="size-3.5 text-brand" />
          Личный кабинет nikalimp.ru
        </div>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Аналитика, аудиты и контент-план в одном окне
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Вход по коду через Telegram-бота @{bot} — без паролей и лишних писем. После входа кабинет предложит выбрать задачу: проверить сайт или обсудить новый проект.
        </p>
        <ul className="space-y-3 pt-2">
          {FEATURES.map((f) => (
            <li key={f.title} className="flex items-start gap-3">
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border bg-card text-brand">
                <f.icon className="size-4" />
              </span>
              <div>
                <p className="text-sm font-medium">{f.title}</p>
                <p className="text-xs leading-relaxed text-muted-foreground">{f.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-xl border bg-card p-6 shadow-sm sm:p-7">
        {step === "start" ? (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-semibold">Вход и регистрация</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Если аккаунта ещё нет, он создастся автоматически при первом входе.
              </p>
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border bg-background p-3 text-xs leading-relaxed text-muted-foreground">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => {
                  setConsent(e.target.checked);
                  if (error) setError("");
                }}
                className="mt-0.5 size-4 rounded border-border accent-brand"
              />
              <span>
                Соглашаюсь с{" "}
                <Link href="/privacy-policy/" target="_blank" className="text-foreground underline underline-offset-2 hover:text-brand">
                  политикой конфиденциальности
                </Link>{" "}
                и даю{" "}
                <Link href="/consent/" target="_blank" className="text-foreground underline underline-offset-2 hover:text-brand">
                  согласие на обработку персональных данных
                </Link>
                .
              </span>
            </label>

            {error && (
              <p className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400" role="alert">
                {error}
              </p>
            )}

            <Button type="button" size="lg" className="w-full" disabled={busy} onClick={startLogin}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
              Войти через Telegram
            </Button>

            <p className="text-center text-[11px] text-muted-foreground">
              Откроется бот @{bot} — нажмите «Запустить» и введите полученный код.
            </p>
          </div>
        ) : (
          <form onSubmit={verifyCode} className="space-y-5">
            <div>
              <h2 className="text-lg font-semibold">Введите код из Telegram</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Откройте бота @{bot}, нажмите «Запустить» и скопируйте 6-значный код сюда.
              </p>
            </div>

            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between rounded-lg border bg-background px-3.5 py-2.5 text-sm font-medium transition-colors hover:bg-accent"
            >
              <span className="flex items-center gap-2">
                <Send className="size-4 text-brand" />
                Открыть @{bot} в Telegram
              </span>
              <ExternalLink className="size-3.5 text-muted-foreground" />
            </a>

            <div className="space-y-1.5">
              <label htmlFor="acc-code" className="text-xs font-medium text-muted-foreground">
                Код подтверждения (6 цифр)
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  id="acc-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="123456"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                    if (error) setError("");
                  }}
                  className="h-11 w-full rounded-md border bg-background pl-9 pr-3 font-mono text-lg tracking-[0.28em] outline-none transition-colors focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
                  autoFocus
                />
              </div>
            </div>

            {error && (
              <p className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400" role="alert">
                {error}
              </p>
            )}

            <Button type="submit" size="lg" className="w-full" disabled={busy || code.length < 6}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
              Подтвердить и войти
            </Button>

            <button
              type="button"
              onClick={() => {
                setStep("start");
                setCode("");
                setError("");
              }}
              className="w-full text-center text-xs text-muted-foreground hover:text-foreground"
            >
              Начать вход заново
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
