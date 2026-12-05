"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";

const field = "w-full rounded-lg border bg-background px-3 py-2 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

export function IdeaForm() {
  const telegram = useRef<HTMLInputElement>(null);
  const editedTelegram = useRef(false);
  const [hasContact, setHasContact] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/account.php?a=me", { signal: controller.signal, cache: "no-store" })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => {
        const username = data?.user?.tgUsername;
        if (telegram.current && !telegram.current.value && !editedTelegram.current && typeof username === "string" && /^[a-z\d_]{1,32}$/i.test(username)) {
          telegram.current.value = `@${username}`;
          setHasContact(true);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state === "sending" || state === "sent") return;
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    setState("sending");
    setError("");
    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) {
        setError(typeof data?.error === "string" ? data.error : "Не удалось отправить идею. Попробуйте ещё раз.");
        setState("error");
        return;
      }
      setState("sent");
    } catch {
      setError("Не удалось отправить идею. Попробуйте ещё раз.");
      setState("error");
    }
  }

  return (
    <div className="mt-5">
      <p id="idea-sent" className="hidden scroll-mt-24 text-sm font-medium target:block" role="status">Спасибо, идея отправлена.</p>
      <p id="idea-error" className="hidden scroll-mt-24 text-sm text-red-700 target:block dark:text-red-400">Не удалось отправить идею. Проверьте поля и попробуйте ещё раз.</p>
      <p role="status" className="text-sm font-medium">{state === "sent" && "Спасибо, идея отправлена."}</p>
      {state !== "sent" && (
        <form method="post" action="/api/lead.php" onSubmit={submit} aria-labelledby="idea-title" className="grid gap-4">
          <input type="hidden" name="offer" value="backlog-idea" />
          <div hidden><label>Оставьте поле пустым <input name="company" tabIndex={-1} autoComplete="off" /></label></div>
          <label className="grid gap-1.5 text-sm font-medium">
            Ваша идея
            <textarea name="task" required rows={3} maxLength={2000} className={field} />
          </label>
          <label className="grid max-w-sm gap-1.5 text-sm">
            <span><strong className="font-medium">Telegram</strong> <span className="text-muted-foreground">(по желанию)</span></span>
            <input
              name="contact"
              ref={telegram}
              maxLength={45}
              placeholder="@username"
              autoComplete="off"
              className={field}
              onInput={(event) => {
                editedTelegram.current = true;
                setHasContact(Boolean(event.currentTarget.value.trim()));
              }}
            />
          </label>
          <label className="flex items-start gap-2 text-sm text-muted-foreground">
            <input type="checkbox" name="consent" value="yes" required={hasContact} className="mt-0.5 size-4 shrink-0 accent-[var(--brand)]" />
            <span>Если указываете Telegram, примите <a href="/consent/" className="underline underline-offset-4">согласие на обработку персональных данных</a>.</span>
          </label>
          {error && <p role="alert" className="text-sm text-red-700 dark:text-red-400">{error}</p>}
          <div><Button type="submit" size="lg" disabled={state === "sending"}>{state === "sending" ? "Отправляю…" : "Отправить идею"}</Button></div>
        </form>
      )}
    </div>
  );
}
