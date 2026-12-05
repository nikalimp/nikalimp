"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";

const field = "w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function GeoSchemaGenerators({ host, name, description }: { host: string; name?: string | null; description?: string | null }) {
  const [pairs, setPairs] = useState(() => [{ question: "", answer: "" }]);
  const [faq, setFaq] = useState("");
  const [organization, setOrganization] = useState("");
  const [status, setStatus] = useState("");

  function generateFaq(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pairs.some(({ question, answer }) => !question.trim() || !answer.trim())) { setStatus("Заполните вопрос и ответ в каждой строке."); return; }
    setStatus("");
    setFaq(JSON.stringify({
      "@context": "https://schema.org", "@type": "FAQPage",
      mainEntity: pairs.map(({ question, answer }) => ({ "@type": "Question", name: question.trim(), acceptedAnswer: { "@type": "Answer", text: answer.trim() } })),
    }, null, 2).replaceAll("<", "\\u003c"));
  }

  function generateOrganization(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const desc = String(form.get("description") ?? "").trim();
    if (!name) { setStatus("Укажите название организации."); return; }
    setStatus("");
    setOrganization(JSON.stringify({
      "@context": "https://schema.org", "@type": "Organization",
      "@id": `https://${host}/#organization`, name, url: `https://${host}/`, ...(desc ? { description: desc } : {}),
    }, null, 2).replaceAll("<", "\\u003c"));
  }

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setStatus("Разметка скопирована.");
    } catch {
      setStatus("Выделите и скопируйте разметку из поля.");
    }
  }

  return (
    <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
      <h2 className="text-lg font-semibold">Генераторы JSON-LD</h2>
      <p className="text-sm text-muted-foreground">Разметка использует данные, которые вы ввели. Для FAQ берите вопросы и ответы, которые уже видны на странице.</p>
      <details className="rounded-md border p-3">
        <summary className="cursor-pointer font-medium">FAQ</summary>
        <form className="mt-3 space-y-2" onSubmit={generateFaq}>
          {pairs.map((pair, i) => (
            <div key={i} className="space-y-2">
              <input required className={field} placeholder="Вопрос" aria-label={`Вопрос FAQ ${i + 1}`} value={pair.question} onChange={(event) => {
                const question = event.currentTarget.value;
                setPairs((list) => list.map((item, index) => index === i ? { ...item, question } : item));
              }} />
              <textarea required rows={2} className={field} placeholder="Ответ" aria-label={`Ответ FAQ ${i + 1}`} value={pair.answer} onChange={(event) => {
                const answer = event.currentTarget.value;
                setPairs((list) => list.map((item, index) => index === i ? { ...item, answer } : item));
              }} />
              {pairs.length > 1 && <Button size="sm" variant="ghost" type="button" onClick={() => setPairs((list) => list.filter((_, index) => index !== i))}>Убрать пару</Button>}
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={pairs.length >= 30} onClick={() => setPairs((list) => [...list, { question: "", answer: "" }])}>Добавить вопрос</Button>
            <Button type="submit">Создать FAQ JSON-LD</Button>
          </div>
        </form>
        {faq && <><textarea className={`${field} mt-3 font-mono`} readOnly rows={8} aria-label="JSON-LD для FAQ" value={faq} /><Button type="button" variant="outline" onClick={() => void copy(faq)}>Копировать FAQ</Button></>}
      </details>
      <details className="rounded-md border p-3">
        <summary className="cursor-pointer font-medium">Organization</summary>
        <form className="mt-3 space-y-2" onSubmit={generateOrganization}>
          <label className="grid gap-1 text-sm">Название организации<input name="name" className={field} required defaultValue={name ?? ""} /></label>
          <label className="grid gap-1 text-sm">Описание<textarea name="description" className={field} rows={3} defaultValue={description ?? ""} /></label>
          <Button type="submit">Создать Organization JSON-LD</Button>
        </form>
        {organization && <><textarea className={`${field} mt-3 font-mono`} readOnly rows={8} aria-label="JSON-LD для организации" value={organization} /><Button type="button" variant="outline" onClick={() => void copy(organization)}>Копировать Organization</Button></>}
      </details>
      <p role="status" className="text-sm text-muted-foreground">{status}</p>
    </section>
  );
}
