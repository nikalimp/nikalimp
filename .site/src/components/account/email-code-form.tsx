import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OtpField } from "@/components/ui/otp-field";
import { accPost, type AccountUser } from "@/lib/account";

export function LoginConsent({ checked, onChange }: { checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 text-sm leading-relaxed">
      <input
        type="checkbox"
        checked={checked}
        required
        onChange={(e) => onChange(e.target.checked)}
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
  );
}

type EmailCodeProps = (
  | { mode: "login"; onLogin: (user: AccountUser) => void }
  | { mode: "link"; initialEmail: string; onLinked: (email: string) => void }
) & { onCancel: () => void };

export function EmailCodeForm(props: EmailCodeProps) {
  const link = props.mode === "link";
  const id = useId();
  const [email, setEmail] = useState(props.mode === "link" ? props.initialEmail : "");
  const [token, setToken] = useState("");
  const [code, setCode] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [canResend, setCanResend] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    document.getElementById(token ? `${id}-code` : id)?.focus();
    if (!token) return;
    const timer = setTimeout(() => setCanResend(true), 60_000);
    return () => clearTimeout(timer);
  }, [id, token]);

  async function requestCode() {
    setBusy(true);
    setError("");
    try {
      const res = await accPost<{ token: string }>("email_start", { email: email.trim(), link, consent });
      setCode("");
      setCanResend(false);
      setToken(res.token);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || (!link && !consent)) return;
    if (!token) {
      await requestCode();
      return;
    }
    if (code.length !== 6) return;
    setBusy(true);
    setError("");
    try {
      const payload = { token, code, link, consent };
      if (props.mode === "link") {
        const res = await accPost<{ email: string }>("email_verify", payload);
        props.onLinked(res.email);
      } else {
        const res = await accPost<{ user: AccountUser }>("email_verify", payload);
        props.onLogin(res.user);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {token ? (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground" role="status">
            Отправили код на <strong className="break-all text-foreground">{email.trim()}</strong>. Введите 6 цифр из письма.
            Код действует 10 минут.
          </p>
          <OtpField
            id={`${id}-code`}
            className="gap-1.5 [&_input]:w-9 sm:[&_input]:w-12"
            value={code}
            disabled={busy}
            onValueChange={(value) => { setCode(value); setError(""); }}
          />
          <p className="text-xs text-muted-foreground">Если письма нет, проверьте папку «Спам».</p>
        </div>
      ) : (
        <div className="space-y-2">
          <label htmlFor={id} className="text-sm font-medium">Почта для входа</label>
          <input
            id={id}
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            required
            maxLength={254}
            disabled={busy}
            value={email}
            onChange={(e) => { setEmail(e.target.value); setError(""); }}
            className="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
          />
          {!link && (
            <p className="text-xs text-muted-foreground">
              Уже есть кабинет в Telegram? Войдите через Telegram и подтвердите почту в профиле.
            </p>
          )}
        </div>
      )}
      {error && (
        <p className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" className="w-full" disabled={busy || (!link && !consent) || Boolean(token && code.length !== 6)}>
        {busy && <Loader2 className="size-4 animate-spin" />}
        {token ? (link ? "Подтвердить почту" : "Войти") : "Отправить код"}
      </Button>
      {!link && !token && <LoginConsent checked={consent} onChange={setConsent} />}
      <div className="flex flex-wrap justify-center gap-x-3 gap-y-1">
        {token && (
          <>
            <Button type="button" variant="ghost" size="sm" disabled={busy || !canResend} onClick={() => void requestCode()}>
              {canResend ? "Запросить новый код" : "Новый код через минуту"}
            </Button>
            <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => { setToken(""); setCode(""); setError(""); }}>
              Изменить адрес
            </Button>
          </>
        )}
        <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={props.onCancel}>
          {link ? "Отмена" : "К способам входа"}
        </Button>
      </div>
    </form>
  );
}
