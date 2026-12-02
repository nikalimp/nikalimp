"use client";

import { useState } from "react";
import { ArrowRight, Bot, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { OrderButton } from "./order-banner";

const MODELS = ["Яндекс Алиса", "ChatGPT", "Perplexity", "DeepSeek"];

export function GeoTab({
  site,
  onRunGeoAudit,
}: {
  site: string;
  onRunGeoAudit: () => void;
}) {
  const host = site ? site.replace(/^https?:\/\//i, "").replace(/\/.*$/, "") : "ваш-сайт.ru";
  const [queries, setQueries] = useState([
    `Кто делает лучшие услуги в моей нише в России?`,
    `Какие компании сравнить с ${host}?`,
    `Отзывы и репутация ${host}`,
    `Сколько стоят услуги как у ${host}?`,
    `К кому обратиться за решением задачи под ключ?`,
  ]);

  function updateQuery(i: number, val: string) {
    setQueries((prev) => prev.map((q, idx) => (idx === i ? val : q)));
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="border-brand/40 text-brand">
                <Sparkles className="mr-1 size-3" /> GEO-экспресс
              </Badge>
              <span className="text-xs text-muted-foreground">5 запросов × 4 нейросети</span>
            </div>
            <h2 className="text-base font-semibold">Видимость сайта в ответах нейросетей</h2>
            <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">
              Проверим, упоминают ли {host} Алиса, ChatGPT, Perplexity и DeepSeek, кого они рекомендуют вместо вас и какие источники цитируют.
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={onRunGeoAudit}>
            Тех-проверка GEO <ArrowRight className="size-3.5" />
          </Button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {MODELS.map((m) => (
            <span key={m} className="inline-flex items-center gap-1.5 rounded-md border bg-background px-2.5 py-1 text-xs text-muted-foreground">
              <Bot className="size-3.5 text-brand" />
              {m}
            </span>
          ))}
        </div>
      </div>

      <div className="rounded-xl border bg-card p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold">Пул из 5 запросов для экспресс-замера</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Отредактируйте запросы под вашу нишу и отправьте на бесплатный экспресс-замер — пришлём таблицу упоминаний и скриншоты в Telegram.
          </p>
        </div>

        <div className="space-y-2.5">
          {queries.map((q, i) => (
            <div key={i} className="flex items-center gap-2.5">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-muted font-mono text-xs text-muted-foreground">
                {i + 1}
              </span>
              <input
                type="text"
                value={q}
                onChange={(e) => updateQuery(i, e.target.value)}
                className="h-9 w-full rounded-md border bg-background px-3 text-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
              />
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <p className="text-xs text-muted-foreground">
            Живой прогон в 4 нейросетях выполняем вручную и отдаём готовый отчёт в Telegram.
          </p>
          <OrderButton
            kind="geo"
            label="Заказать бесплатный GEO-экспресс"
            note={`Запросы: ${queries.filter(Boolean).join(" | ")}`}
          />
        </div>
      </div>
    </div>
  );
}
