"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, CheckCircle2, Clock, Loader2, RefreshCw, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OtpField } from "@/components/ui/otp-field";
import { accPost, type AccountUser } from "@/lib/account";
import { cn } from "@/lib/utils";

/** Сервер принимает подтверждение в боте 15 минут после создания ссылки; обновляем ссылку заранее. */
const TOKEN_REFRESH_MS = 12 * 60 * 1000;
/** Код от бота действует 10 минут. */
const CODE_TTL_S = 10 * 60;

function fmtTimer(s: number) {
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

function Step({ n, done, active, children }: { n: number; done: boolean; active: boolean; children: React.ReactNode }) {
  return (
    <li className="relative flex gap-3 pb-5 last:pb-0">
      <span
        className={cn(
          "relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-colors",
          done ? "border-emerald-500 bg-emerald-500 text-white" : active ? "border-brand bg-brand-bg text-brand" : "bg-background text-muted-foreground",
        )}
      >
        {done ? <Check className="pop-check size-4" /> : n}
      </span>
      <div className="min-w-0 flex-1 pt-0.5">{children}</div>
    </li>
  );
}

export function LoginView({ bot, requestedSite, onLogin }: { bot: string; requestedSite: string; onLogin: (user: AccountUser) => void }) {
  const [consent, setConsent] = useState(false);
  const [shake, setShake] = useState(false);
  const [token, setToken] = useState("");
  const [link, setLink] = useState("");
  const [opened, setOpened] = useState(false);
  const [left, setLeft] = useState(CODE_TTL_S);
  const [code, setCode] = useState("");
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const tried = useRef("");

  useEffect(() => {
    if (requestedSite) {
      try {
        sessionStorage.setItem("nk_pending_site", requestedSite);
      } catch {}
    }
  }, [requestedSite]);

  // Ссылку на бота готовим заранее: тогда кнопка — обычная ссылка, и Safari не блокирует переход.
  async function prepareLink() {
    try {
      const res = await accPost<{ token: string; link: string }>("login_start", {});
      setToken(res.token);
      setLink(res.link);
      tried.current = "";
    } catch (e) {
      setError((e as Error).message);
    }
  }

  useEffect(() => {
    void prepareLink();
  }, []);

  useEffect(() => {
    if (opened) return;
    const t = setInterval(() => void prepareLink(), TOKEN_REFRESH_MS);
    return () => clearInterval(t);
  }, [opened]);

  useEffect(() => {
    if (!opened || success) return;
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [opened, success]);

  async function verify(digits: string) {
    setVerifyBusy(true);
    setError("");
    try {
      const res = await accPost<{ user: AccountUser }>("login_verify", { token, code: digits, consent: true });
      setSuccess(true);
      setTimeout(() => onLogin(res.user), 900);
    } catch (err) {
      setError((err as Error).message);
      setVerifyBusy(false);
    }
  }

  // Автоотправка: как только введены 6 цифр, код проверяется без кнопки.
  useEffect(() => {
    const digits = code.replace(/\D/g, "");
    if (digits.length !== 6 || !token || !consent || verifyBusy || success) return;
    if (tried.current === token + digits) return;
    tried.current = token + digits;
    void verify(digits);
  }, [code, token, consent]); // eslint-disable-line react-hooks/exhaustive-deps

  function needConsent() {
    setShake(false);
    requestAnimationFrame(() => setShake(true));
    setError("Сначала поставьте галочку согласия — без неё вход невозможен.");
  }

  function onOpenClick(e: React.MouseEvent<HTMLAnchorElement>) {
    if (!consent) {
      e.preventDefault();
      needConsent();
      return;
    }
    if (!link) {
      e.preventDefault();
      return;
    }
    setOpened(true);
    setLeft(CODE_TTL_S);
    setError("");
  }

  async function restart() {
    setOpened(false);
    setCode("");
    setError("");
    setLeft(CODE_TTL_S);
    await prepareLink();
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!consent) return needConsent();
    const digits = code.replace(/\D/g, "");
    if (!opened) return setError("Сначала откройте бота в Telegram — он пришлёт код.");
    if (digits.length !== 6) return setError("Введите 6 цифр из сообщения бота.");
    tried.current = token + digits;
    void verify(digits);
  }

  if (success) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-24 text-center" role="status">
        <span className="pop-check flex size-16 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/30">
          <Check className="size-8" />
        </span>
        <h1 className="text-2xl font-semibold tracking-tight">Готово, вы вошли</h1>
        <p className="text-sm text-muted-foreground">{requestedSite ? "Открываем аудит сайта…" : "Открываем личный кабинет…"}</p>
      </div>
    );
  }

  const expired = opened && (left === 0 || /заново|устарел/i.test(error));

  return (
    <div className="mx-auto max-w-md space-y-6 py-10 md:py-16">
      <div className="space-y-3 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
          <CheckCircle2 className="size-3.5 text-brand" />
          Личный кабинет nikalimp.ru
        </div>
        <h1 className="text-3xl font-semibold tracking-tight">Вход за 3 шага</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">Без паролей и писем: код придёт от бота @{bot} в Telegram.</p>
        {requestedSite && (
          <p className="rounded-lg border bg-card px-3 py-2 text-left text-sm">
            После входа сразу проверим <strong className="break-all">{requestedSite}</strong>
          </p>
        )}
      </div>

      <form onSubmit={submit} className="rounded-xl border bg-card p-6 shadow-sm sm:p-7">
        <ol className="relative before:absolute before:bottom-4 before:left-3.5 before:top-4 before:w-px before:bg-border">
          <Step n={1} done={consent} active={!consent}>
            <label className={cn("flex cursor-pointer items-start gap-2.5 text-sm leading-relaxed", shake && "shake-x")} onAnimationEnd={() => setShake(false)}>
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => {
                  setConsent(e.target.checked);
                  if (error) setError("");
                }}
                className="mt-1 size-4 shrink-0 rounded border-border accent-brand"
              />
              <span className="text-muted-foreground">
                Соглашаюсь с{" "}
                <Link href="/privacy-policy/" target="_blank" className="text-foreground underline underline-offset-2 hover:text-brand">
                  политикой конфиденциальности
                </Link>{" "}
                и даю{" "}
                <Link href="/consent/" target="_blank" className="text-foreground underline underline-offset-2 hover:text-brand">
                  согласие на обработку персональных данных
                </Link>
              </span>
            </label>
          </Step>

          <Step n={2} done={opened} active={consent && !opened}>
            <p className="mb-2 text-sm font-medium">Откройте бота и нажмите «Запустить»</p>
            <Button asChild size="lg" variant={opened ? "outline" : "default"} className={cn("w-full", !consent && "opacity-60")}>
              <a href={link || "#"} target="_blank" rel="noopener noreferrer" onClick={onOpenClick} aria-disabled={!consent || !link}>
                {link ? <Send className="size-4" /> : <Loader2 className="size-4 animate-spin" />}
                {opened ? "Открыть бота ещё раз" : "Открыть Telegram"}
              </a>
            </Button>
          </Step>

          <Step n={3} done={false} active={opened}>
            <label htmlFor="acc-code" className="mb-2 block text-sm font-medium">
              Вставьте код из сообщения бота
            </label>
            <p className="-mt-1 mb-2 text-xs text-muted-foreground">Вход произойдёт сам после 6-й цифры.</p>
            <OtpField
              id="acc-code"
              value={code}
              invalid={Boolean(error && code.length === 6)}
              disabled={verifyBusy}
              onValueChange={(next) => {
                setCode(next);
                if (error) setError("");
              }}
            />
            {opened && (
              <p className="mt-2 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                {expired ? (
                  <button type="button" onClick={() => void restart()} className="inline-flex items-center gap-1 font-medium text-brand hover:underline">
                    <RefreshCw className="size-3.5" /> Код устарел — получить новый код
                  </button>
                ) : verifyBusy ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" /> Проверяем код…
                  </>
                ) : (
                  <>
                    <Clock className="size-3.5" /> Код действует {fmtTimer(left)}
                    <span aria-hidden="true">·</span>
                    <button type="button" onClick={() => void restart()} className="font-medium text-brand hover:underline">
                      Получить новый код
                    </button>
                  </>
                )}
              </p>
            )}
          </Step>
        </ol>

        {error && (
          <p className="mt-4 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400" role="alert">
            {error}
          </p>
        )}

        {/* Запасная кнопка: на случай, если автоотправка не сработала */}
        {opened && code.replace(/\D/g, "").length === 6 && error && (
          <Button type="submit" size="lg" className="mt-4 w-full" disabled={verifyBusy}>
            {verifyBusy ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
            Войти ещё раз
          </Button>
        )}
      </form>
    </div>
  );
}
