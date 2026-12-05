"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { accPost, type AccountProject } from "@/lib/account";
import { BusinessCategorySelect } from "./business-category-select";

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

export function ProjectForm({ suggestedUrl = "", categories, onAdded, onCancel }: {
  suggestedUrl?: string;
  categories: Record<string, string>;
  onAdded: (projects: AccountProject[], id: number) => void;
  onCancel?: () => void;
}) {
  const [url, setUrl] = useState(suggestedUrl);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [loadingSite, setLoadingSite] = useState(false);
  const [busy, setBusy] = useState(false);
  const [source, setSource] = useState("");
  const [hint, setHint] = useState("");
  const [error, setError] = useState("");
  const dirty = useRef({ name: false, description: false });
  const lastLoaded = useRef("");
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  const scan = useCallback(async (force = false) => {
    const site = parseSite(url);
    if (!site || (!force && lastLoaded.current === site)) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    lastLoaded.current = site;
    setLoadingSite(true);
    setHint("");
    setSource("");
    try {
      const result = await fetch("/api/audit.php", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: site, preview: true }), signal: controller.signal,
      });
      const data = await result.json();
      if (!result.ok || !data.ok) throw new Error("Заполните данные вручную или повторите загрузку.");
      if (typeof data.name === "string" && !dirty.current.name) setName(data.name.slice(0, 100));
      if (typeof data.description === "string" && !dirty.current.description) setDescription(data.description.slice(0, 400));
      if (data.name || data.description) setSource(typeof data.source === "string" ? data.source : site);
      else setHint("На странице нет названия или описания. Их можно ввести вручную.");
    } catch {
      if (!controller.signal.aborted) setHint("Не удалось получить данные сайта. Можно заполнить поля вручную.");
    } finally {
      if (!controller.signal.aborted) setLoadingSite(false);
    }
  }, [url]);

  useEffect(() => {
    const timer = window.setTimeout(() => void scan(), 900);
    return () => window.clearTimeout(timer);
  }, [scan]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    const site = parseSite(url);
    if (!site) { setError("Укажите адрес сайта, например example.ru."); return; }
    setBusy(true);
    try {
      const data = await accPost<{ id: number; projects: AccountProject[] }>("project_add", { url: site, category, name, description });
      onAdded(data.projects, data.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-2 text-left">
      <label className="grid gap-1 text-xs font-medium">Адрес сайта
        <input className={field} placeholder="example.ru" inputMode="url" required value={url} onBlur={() => void scan()}
          onChange={(event) => {
            const next = event.currentTarget.value;
            if (parseSite(next) !== parseSite(url)) {
              request.current?.abort();
              lastLoaded.current = "";
              if (!dirty.current.name) setName("");
              if (!dirty.current.description) setDescription("");
              setSource("");
              setHint("");
              setLoadingSite(false);
            }
            setUrl(next);
          }} />
      </label>
      <Button type="button" variant="outline" size="sm" disabled={loadingSite || !parseSite(url)}
        onMouseDown={(event) => event.preventDefault()} onClick={() => void scan(true)}>
        {loadingSite ? <><Loader2 className="animate-spin" /> Читаю данные сайта…</> : "Подставить данные сайта"}
      </Button>
      <p role="status" className="break-words text-xs text-muted-foreground">{loadingSite ? "Загружаем название и описание." : hint || (source && `Источник: ${source}`)}</p>
      <label className="grid gap-1 text-xs font-medium">Название проекта
        <input className={field} maxLength={100} value={name} onChange={(event) => { dirty.current.name = true; setName(event.currentTarget.value); }} />
      </label>
      <label className="grid gap-1 text-xs font-medium">Описание
        <textarea className={field} rows={2} maxLength={400} value={description} onChange={(event) => { dirty.current.description = true; setDescription(event.currentTarget.value); }} />
      </label>
      <BusinessCategorySelect categories={categories} value={category} onChange={(event) => setCategory(event.currentTarget.value)} />
      {error && <p role="alert" className="text-xs text-red-700 dark:text-red-400">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={busy}>{busy ? "Добавляю…" : "Добавить проект"}</Button>
        {onCancel && <Button type="button" size="sm" variant="ghost" onClick={onCancel}>Отмена</Button>}
      </div>
    </form>
  );
}
