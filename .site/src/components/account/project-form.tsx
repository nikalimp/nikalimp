"use client";

import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { accPost, type AccountProject } from "@/lib/account";

const field = "w-full rounded-md border bg-background px-2.5 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

function parseSite(input: string) {
  const value = input.trim();
  if (!value) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    if (!/^[\w.-]+\.[a-z0-9-]{2,}$/i.test(url.hostname) || url.username || url.password) return null;
    return `https://${url.hostname}/`;
  } catch {
    return null;
  }
}

export function ProjectForm({
  suggestedUrl = "",
  onAdded,
  onCancel,
  submitLabel = "Добавить проект",
}: {
  suggestedUrl?: string;
  submitLabel?: string;
  onAdded: (projects: AccountProject[], id: number) => void;
  onCancel?: () => void;
}) {
  const [url, setUrl] = useState(suggestedUrl);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    const site = parseSite(url);
    if (!site) {
      setError("Укажите адрес сайта, например example.ru.");
      return;
    }
    setBusy(true);
    try {
      const data = await accPost<{ id: number; projects: AccountProject[] }>("project_add", { url: site });
      onAdded(data.projects, data.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-2 text-left">
      <label className="grid gap-1 text-xs font-medium">
        Адрес сайта
        <input
          className={field}
          placeholder="example.ru"
          inputMode="url"
          required
          autoFocus
          value={url}
          onChange={(event) => setUrl(event.currentTarget.value)}
        />
      </label>
      {error && <p role="alert" className="text-xs text-red-700 dark:text-red-400">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={busy}>
          {busy && <Loader2 className="size-3.5 animate-spin" />}
          {busy ? "Добавляю…" : submitLabel}
        </Button>
        {onCancel && <Button type="button" size="sm" variant="ghost" onClick={onCancel}>Отмена</Button>}
      </div>
    </form>
  );
}
