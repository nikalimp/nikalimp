"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Copy, ExternalLink, Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OrderButton } from "./order-banner";
import { numFmt } from "@/lib/account";
import { REGIONS } from "@/lib/semantics";

type WordstatRow = { phrase: string; count: number };

export function SemanticsTab() {
  const [phrase, setPhrase] = useState("");
  const [region, setRegion] = useState("213");
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [rows, setRows] = useState<WordstatRow[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch("/api/wordstat.php?status", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((d) => {
        setEnabled(Boolean(d.enabled));
        if (d.enabled) {
          return fetch("/api/wordstat.php", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "check", code: "" }),
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((c) => {
              if (c && typeof c.left === "number") setLeft(c.left);
            });
        }
      })
      .catch(() => setEnabled(false));
  }, []);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    const q = phrase.trim();
    if (!q) return;
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/wordstat.php", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "top", code: "", phrase: q, region }),
      });
      const d = await r.json().catch(() => ({ error: "Вордстат не ответил" }));
      if (!r.ok) throw new Error(d.error || "Ошибка запроса к Вордстату");
      setRows(Array.isArray(d.results) ? d.results : []);
      if (typeof d.left === "number") setLeft(d.left);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function copyList() {
    const text = rows.map((r) => `${r.phrase}\t${r.count}`).join("\n");
    navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">Сбор семантики (Яндекс Вордстат)</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Для авторизованных пользователей кабинета доступен бесплатный лимит запросов в месяц без кода доступа.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            {left !== null && (
              <span className="rounded-md border bg-muted/50 px-2.5 py-1 font-medium tabular-nums">
                Осталось запросов: {left}
              </span>
            )}
            <Link href="/semantics/" target="_blank" className="inline-flex items-center gap-1 text-brand hover:underline">
              Полный инструмент <ExternalLink className="size-3" />
            </Link>
          </div>
        </div>

        <form onSubmit={search} className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            placeholder="Например: ремонт квартир под ключ"
            value={phrase}
            onChange={(e) => setPhrase(e.target.value)}
            className="h-10 flex-1 rounded-md border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
          />
          <select
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            aria-label="Регион"
            className="h-10 rounded-md border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
          >
            {REGIONS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
          <Button type="submit" disabled={busy || enabled === false} className="h-10">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
            Собрать
          </Button>
        </form>

        {enabled === false && (
          <p className="mt-3 text-xs text-muted-foreground">
            Прокси Вордстата пока не подключён на сервере. Вы можете воспользоваться бесплатным разбором списков в{" "}
            <Link href="/semantics/" className="text-brand underline">
              полном инструменте
            </Link>
            .
          </p>
        )}

        {error && (
          <p className="mt-3 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400" role="alert">
            {error}
          </p>
        )}
      </div>

      {rows.length > 0 && (
        <div className="rounded-xl border bg-card">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <span className="text-sm font-medium">Найдено фраз: {rows.length}</span>
            <Button type="button" size="sm" variant="outline" onClick={copyList}>
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copied ? "Скопировано" : "Копировать для Excel"}
            </Button>
          </div>
          <div className="max-h-96 overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-card">
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="px-4 py-2 font-normal">Запрос</th>
                  <th className="px-4 py-2 text-right font-normal">Показов в месяц</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 100).map((r) => (
                  <tr key={r.phrase} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-2">{r.phrase}</td>
                    <td className="px-4 py-2 text-right font-mono text-xs tabular-nums text-muted-foreground">
                      {numFmt.format(r.count)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
        <p className="text-xs text-muted-foreground">
          Нужно полное семантическое ядро с кластеризацией и структурой страниц?
        </p>
        <OrderButton kind="semantics" label="Заказать сбор семантики" />
      </div>
    </div>
  );
}
