"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ExternalLink, KeyRound, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { accPost, type AccountUser } from "@/lib/account";
import { cn } from "@/lib/utils";

export function LoginView({ bot, onLogin }: { bot: string; onLogin: (user: AccountUser) => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [consent, setConsent] = useState(false);
  const [token, setToken] = useState("");
  const [link, setLink] = useState("");
  const [code, setCode] = useState("");
  const [codeBusy, setCodeBusy] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [error, setError] = useState("");

  async function requestCode() {
    setCodeBusy(true);
    setError("");
    try {
      const res = await accPost<{ token: string; link: string }>("login_start", {});
      setToken(res.token);
      setLink(res.link);
      window.open(res.link, "_blank", "noopener,noreferrer");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCodeBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      setError("Сначала нажмите «Получить код в Telegram» и запустите бота.");
      return;
    }
    const digits = code.replace(/\D/g, "");
    if (digits.length !== 6) {
      setError("Введите 6 цифр из сообщения бота.");
      return;
    }
    if (mode === "register" && !consent) {
      setError("Поставьте галочку согласия на обработку персональных данных.");
      return;
    }
    setVerifyBusy(true);
    setError("");
    try {
      const res = await accPost<{ user: AccountUser }>("login_verify", {
        token,
        code: digits,
        consent: mode === "register" ? consent : false,
      });
      onLogin(res.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setVerifyBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-6 py-10 md:py-16">
      <div className="space-y-3 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
          <CheckCircle2 className="size-3.5 text-brand" />
          Личный кабинет nikalimp.ru
        </div>
        <h1 className="text-3xl font-semibold tracking-tight">
          {mode === "login" ? "Вход в кабинет" : "Регистрация"}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          По одноразовому коду через Telegram-бота @{bot} — без паролей и писем.
        </p>
      </div>

      <form onSubmit={submit} className="space-y-4 rounded-xl border bg-card p-6 shadow-sm sm:p-7">
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1" role="tablist" aria-label="Вход или регистрация">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "login"}
            onClick={() => {
              setMode("login");
              setError("");
            }}
            className={cn(
              "h-9 rounded-md text-sm font-medium transition-colors",
              mode === "login" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            Вход
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "register"}
            onClick={() => {
              setMode("register");
              setError("");
            }}
            className={cn(
              "h-9 rounded-md text-sm font-medium transition-colors",
              mode === "register" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            Регистрация
          </button>
        </div>

        <div className="space-y-2">
          <Button type="button" variant="outline" size="lg" className="w-full" disabled={codeBusy} onClick={requestCode}>
            {codeBusy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4 text-brand" />}
            Получить код в Telegram
          </Button>
          {link && (
            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 text-xs text-brand hover:underline"
            >
              Бот не открылся? Перейти в @{bot} <ExternalLink className="size-3" />
            </a>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="acc-code" className="text-xs font-medium text-muted-foreground">
            Код из Telegram (6 цифр)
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
            />
          </div>
        </div>

        {mode === "register" && (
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
              и даю{" "}
              <Link href="/consent/" target="_blank" className="text-foreground underline underline-offset-2 hover:text-brand">
                согласие на обработку персональных данных
              </Link>
              .
            </span>
          </label>
        )}

        {error && (
          <p className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400" role="alert">
            {error}
          </p>
        )}

        <Button type="submit" size="lg" className="w-full" disabled={verifyBusy}>
          {verifyBusy ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
          {mode === "login" ? "Войти" : "Зарегистрироваться"}
        </Button>
      </form>
    </div>
  );
}
