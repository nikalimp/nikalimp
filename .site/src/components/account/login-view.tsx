"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Clock, Loader2, Lock, RefreshCw, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OtpField } from "@/components/ui/otp-field";
import { accPost, type AccountUser } from "@/lib/account";
import { buildSeoReport, fetchAuditFacts, keepLoginSite, keepTeaserReport } from "@/lib/audit-run";
import { cn } from "@/lib/utils";

/** Сервер принимает подтверждение в боте 15 минут после создания ссылки; обновляем ссылку заранее. */
const TOKEN_REFRESH_MS = 12 * 60 * 1000;
/** Код от бота действует 10 минут. */
const CODE_TTL_S = 10 * 60;

function fmtTimer(s: number) {
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

/** Вход по кнопке из бота: токен входа и код уже известны, человеку остаётся дать согласие. */
export type LinkLogin = { token: string; code: string };

export function LoginView({
  requestedSite,
  linkLogin,
  onLogin,
}: {
  requestedSite: string;
  linkLogin?: LinkLogin | null;
  onLogin: (user: AccountUser) => void;
}) {
  const [consent, setConsent] = useState(false);
  const [token, setToken] = useState(linkLogin?.token ?? "");
  const [link, setLink] = useState("");
  const [opened, setOpened] = useState(Boolean(linkLogin));
  const [left, setLeft] = useState(CODE_TTL_S);
  const [code, setCode] = useState(linkLogin?.code ?? "");
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (requestedSite) {
      try {
        sessionStorage.setItem("nk_pending_site", requestedSite);
      } catch {}
      keepLoginSite(requestedSite);
    }
  }, [requestedSite]);

  // Ссылку на бота готовим заранее: тогда кнопка — обычная ссылка, и Safari не блокирует переход.
  async function prepareLink() {
    try {
      const res = await accPost<{ token: string; link: string }>("login_start", {});
      setToken(res.token);
      setLink(res.link);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  useEffect(() => {
    // При входе по кнопке из бота токен уже есть: новая ссылка понадобится, только если человек начнёт заново
    if (!linkLogin) void prepareLink();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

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

  useEffect(() => {
    if (!opened || success) return;
    document.getElementById("acc-code")?.focus();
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

  function onOpenClick(e: React.MouseEvent<HTMLAnchorElement>) {
    if (!link) {
      e.preventDefault();
      return;
    }
    if (!opened) setLeft(CODE_TTL_S);
    setOpened(true);
    setError("");
  }

  async function restart() {
    setOpened(false);
    setToken("");
    setCode("");
    setError("");
    setLeft(CODE_TTL_S);
    await prepareLink();
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (verifyBusy || !token || !consent) return;
    const digits = code.replace(/\D/g, "");
    if (!opened) return setError("Сначала откройте бота в Telegram — он пришлёт код.");
    if (digits.length !== 6) return setError("Введите 6 цифр из сообщения бота.");
    if (left === 0) return setError("Код устарел. Получите новый код.");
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

  if (!opened) {
    return (
      <div className="mx-auto max-w-md space-y-6 py-10 md:py-16">
        <div className="space-y-3 text-center">
          <h1 className="text-3xl font-semibold tracking-tight">Вход в личный кабинет</h1>
          {requestedSite && <AuditTeaser site={requestedSite} />}
        </div>

        <div className="space-y-4">
          <Button asChild size="lg" variant="outline" className="w-full border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-100 hover:text-neutral-900 dark:bg-white dark:hover:bg-neutral-100">
            <a href={link || "#"} target="_blank" rel="noopener noreferrer" onClick={onOpenClick} aria-disabled={!link}>
              {link ? <Send className="size-4" /> : <Loader2 className="size-4 animate-spin" />}
              Войти через Telegram
            </a>
          </Button>

          {error && (
            <p className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400" role="alert">
              {error}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md space-y-6 py-10 md:py-16">
      <div className="space-y-3 text-center">
        <h1 className="text-3xl font-semibold tracking-tight">{linkLogin ? "Код уже введён" : "Введите код из Telegram"}</h1>
        <p className="text-sm text-muted-foreground">
          {linkLogin ? "Отметьте согласие ниже и нажмите «Авторизоваться»." : "Нажмите «Запустить» в боте — он пришлёт 6 цифр для входа."}
        </p>
        {requestedSite && <AuditTeaser site={requestedSite} />}
      </div>

      <form onSubmit={submit} className="space-y-5">
        <div>
          <label htmlFor="acc-code" className="sr-only">
            Код из сообщения бота
          </label>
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
        </div>

        {error && (
          <p className="mt-4 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400" role="alert">
            {error}
          </p>
        )}

        <div className="space-y-3">
          <Button type="submit" size="lg" className="w-full" disabled={verifyBusy || !token || !consent}>
            {verifyBusy ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
            Авторизоваться
          </Button>
          <label className="flex cursor-pointer items-start gap-2.5 text-sm leading-relaxed">
            <input
              type="checkbox"
              checked={consent}
              required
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
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 pt-1 text-xs text-muted-foreground">
          {link && (
            <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-foreground hover:underline">
              <Send className="size-3" /> Открыть бота ещё раз
            </a>
          )}
          <span aria-hidden="true">·</span>
          <button type="button" onClick={() => void restart()} className="inline-flex items-center gap-1 hover:text-foreground hover:underline">
            <ArrowLeft className="size-3" /> Назад
          </button>
        </div>
      </form>
    </div>
  );
}

type Teaser = { score: number; fails: number; warns: number; titles: string[] };

function plural(n: number) {
  const a = n % 10, b = n % 100;
  if (a === 1 && b !== 11) return "замечание";
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return "замечания";
  return "замечаний";
}

/** Аудит до входа: проверка идёт, пока человек входит. Итог виден сразу, список проблем — после входа. */
function AuditTeaser({ site }: { site: string }) {
  const [state, setState] = useState<"run" | "done" | "fail">("run");
  const [data, setData] = useState<Teaser | null>(null);

  useEffect(() => {
    let alive = true;
    const key = `nk_teaser_${site}`;
    try {
      const saved = sessionStorage.getItem(key);
      if (saved) {
        setData(JSON.parse(saved) as Teaser);
        setState("done");
        return;
      }
    } catch {}
    fetchAuditFacts(site)
      .then((facts) => {
        const result = buildSeoReport(facts);
        const { total, report } = result;
        keepTeaserReport(site, result);
        const next: Teaser = { score: total, fails: report.counts.fail ?? 0, warns: report.counts.warn ?? 0, titles: report.top.map((t) => t.title) };
        if (!alive) return;
        setData(next);
        setState("done");
        try {
          sessionStorage.setItem(key, JSON.stringify(next));
        } catch {}
        // Карточка клиента: сохраняем итог проверки, без контактов
        void accPost("prospect", { site, score: total, fails: next.fails, warns: next.warns, top: next.titles }).catch(() => {});
      })
      .catch(() => {
        if (alive) setState("fail");
      });
    return () => {
      alive = false;
    };
  }, [site]);

  if (state === "fail") {
    return (
      <p className="rounded-lg border bg-card px-3 py-2 text-left text-sm">
        После входа сразу проверим <strong className="break-all">{site}</strong>
      </p>
    );
  }

  if (state === "run" || !data) {
    return (
      <div className="flex items-center gap-3 rounded-xl border bg-card p-4 text-left" role="status">
        <Loader2 className="size-5 shrink-0 animate-spin text-brand" />
        <div className="min-w-0">
          <p className="text-sm font-medium">
            Проверяем <span className="break-all">{site}</span>…
          </p>
          <p className="text-xs text-muted-foreground">А вы пока войдите — это займёт меньше минуты.</p>
        </div>
      </div>
    );
  }

  const problems = data.fails + data.warns;
  const tone =
    data.score >= 80 ? "text-emerald-600 dark:text-emerald-400" : data.score >= 50 ? "text-amber-600 dark:text-amber-400" : "text-red-600 dark:text-red-400";
  return (
    <div className="report-row space-y-3 rounded-xl border border-brand/30 bg-card p-4 text-left" role="status">
      <div className="flex items-center gap-3">
        <span className={cn("text-3xl font-semibold tabular-nums", tone)}>{data.score}</span>
        <div className="min-w-0 text-sm">
          <p className="font-medium">
            <span className="break-all">{site}</span>: {data.score} из 100
          </p>
          <p className="text-xs text-muted-foreground">
            {problems > 0
              ? `Нашли ${problems} ${plural(problems)}${data.fails ? `, из них критичных: ${data.fails}` : ""}.`
              : "Серьёзных ошибок не нашли."}
          </p>
        </div>
      </div>
      {data.titles.length > 0 && (
        <div className="relative">
          <ul className="select-none space-y-1.5 blur-[5px]" aria-hidden="true">
            {data.titles.slice(0, 3).map((t) => (
              <li key={t} className="rounded-md border bg-background px-3 py-1.5 text-xs">
                {t}
              </li>
            ))}
          </ul>
          <p className="absolute inset-0 flex items-center justify-center gap-1.5 px-2 text-center text-xs font-medium">
            <Lock className="size-3.5 shrink-0 text-brand" /> Войдите, чтобы увидеть список и как исправить
          </p>
        </div>
      )}
    </div>
  );
}
