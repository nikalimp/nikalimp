import { useState } from "react";
import { Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OtpField } from "@/components/ui/otp-field";
import { accPost, type AccountUser } from "@/lib/account";

type Challenge = { token: string; link: string };

export function TelegramLinkForm({ onLinked }: { onLinked: (user: AccountUser) => void }) {
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function prepare() {
    setBusy(true);
    setError("");
    try {
      setChallenge(await accPost<Challenge>("telegram_link_start"));
      setCode("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function verify(event: React.FormEvent) {
    event.preventDefault();
    if (!challenge || busy || code.length !== 6) return;
    setBusy(true);
    setError("");
    try {
      const { user } = await accPost<{ user: AccountUser }>("telegram_link_verify", { token: challenge.token, code });
      onLinked(user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={verify} className="space-y-3">
      {challenge ? (
        <>
          <Button asChild variant="outline">
            <a href={challenge.link} target="_blank" rel="noopener noreferrer">
              <Send className="size-4" />
              Открыть бота в Telegram
            </a>
          </Button>
          <p className="text-sm text-muted-foreground">
            Нажмите «Запустить» в боте. Введите 6 цифр из сообщения.
          </p>
          <OtpField value={code} onValueChange={(value) => { setCode(value); setError(""); }}
            className="justify-start gap-1.5 [&_input]:w-9 sm:[&_input]:w-12" disabled={busy} />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy || code.length !== 6}>Подтвердить Telegram</Button>
            <Button type="button" variant="ghost" disabled={busy} onClick={() => void prepare()}>Получить новый код</Button>
            <Button type="button" variant="ghost" disabled={busy} onClick={() => { setChallenge(null); setCode(""); setError(""); }}>Отмена</Button>
          </div>
        </>
      ) : (
        <Button type="button" variant="outline" disabled={busy} onClick={() => void prepare()}>
          {busy && <Loader2 className="size-4 animate-spin" />}
          Привязать Telegram
        </Button>
      )}
      {error && <p className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400" role="alert">{error}</p>}
    </form>
  );
}
