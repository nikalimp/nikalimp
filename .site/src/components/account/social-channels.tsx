"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Loader2, Plus, Radio, Send, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { accPost, numFmt, type SocialChannel } from "@/lib/account";
import { cn } from "@/lib/utils";

type ChannelPreset = {
  id: string;
  name: string;
  mode: string;
  placeholder: string;
  hint: string;
  platformSlug: string;
};

const PRESETS: ChannelPreset[] = [
  {
    id: "telegram",
    name: "Telegram",
    mode: "Через единого бота @nikalimpbot",
    placeholder: "@your_channel",
    hint: "Добавьте @nikalimpbot администратором канала с правом публикации постов и укажите @username канала.",
    platformSlug: "telegram",
  },
  {
    id: "vk",
    name: "ВКонтакте",
    mode: "VK API (группа или паблик)",
    placeholder: "vk.com/your_group",
    hint: "Укажите ссылку на сообщество. Автопостинг работает через официальный API ВКонтакте по токену сообщества.",
    platformSlug: "vk",
  },
  {
    id: "max",
    name: "MAX",
    mode: "Бот-API мессенджера MAX",
    placeholder: "max.ru/your_channel",
    hint: "Укажите адрес канала в MAX — подключим публикацию анонсов статей синхронно с блогом.",
    platformSlug: "max",
  },
  {
    id: "threads",
    name: "Threads*",
    mode: "Threads Graph API",
    placeholder: "@your_threads",
    hint: "Официальный API для автопостинга коротких постов и веток (*Meta признана экстремистской организацией и запрещена в РФ).",
    platformSlug: "threads",
  },
  {
    id: "x",
    name: "X (Twitter)",
    mode: "X API v2 (автоперевод EN / RU)",
    placeholder: "@your_handle",
    hint: "Автопубликация постов и тредов из статей блога через официальный X API.",
    platformSlug: "x-twitter",
  },
  {
    id: "dzen",
    name: "Дзен",
    mode: "RSS-канал / адаптация статей",
    placeholder: "dzen.ru/your_channel",
    hint: "Синхронизация адаптированных статей и анонсов для поиска Яндекса и Алисы AI.",
    platformSlug: "dzen",
  },
  {
    id: "vc",
    name: "VC.ru / Хабр",
    mode: "Адаптация + публикация",
    placeholder: "vc.ru/u/your_profile",
    hint: "Кросспостинг сильных кейсов и разборов через 2⁠–⁠3 дня после индексации статьи на основном сайте.",
    platformSlug: "vc-ru",
  },
];

export function SocialChannelsPanel({
  channels,
  projectId,
  site,
}: {
  channels?: SocialChannel[];
  projectId: number;
  site?: string;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [handle, setHandle] = useState("");
  const [sending, setSending] = useState(false);
  const [sentIds, setSentIds] = useState<Record<string, boolean>>({});
  const [err, setErr] = useState<string | null>(null);

  const byId = new Map((channels ?? []).map((c) => [c.id.toLowerCase(), c]));
  const activeCount = (channels ?? []).filter((c) => c.status === "connected").length;

  async function submitConnect(preset: ChannelPreset) {
    const clean = handle.trim();
    if (!clean) return;
    setSending(true);
    setErr(null);
    try {
      await accPost("order", {
        kind: "social-channel",
        note: `Подключение канала ${preset.name} (${clean}) для проекта ${site || `#${projectId}`}. Способ: ${preset.mode}`,
      });
      setSentIds((prev) => ({ ...prev, [preset.id]: true }));
      setHandle("");
      setOpenId(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Не удалось отправить запрос");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-brand">
            <Radio className="size-3.5" aria-hidden="true" />
            Каналы дистрибуции
          </p>
          <h2 className="mt-1 text-base font-semibold tracking-tight">Автопостинг и соцсети проекта</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Каждая статья Контент-завода автоматически превращается в посты для подключённых каналов. Для Telegram используется единый бот <span className="font-mono text-foreground">@nikalimpbot</span>.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="rounded-full border bg-background px-2.5 py-1 font-mono text-muted-foreground">
            Активно: <strong className="text-foreground">{activeCount}</strong>
          </span>
          <Link href="/platforms/" className="text-brand hover:underline">
            База площадок →
          </Link>
        </div>
      </div>

      <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {PRESETS.map((preset) => {
          const live = byId.get(preset.id);
          const connected = live?.status === "connected";
          const requested = sentIds[preset.id] || live?.status === "pending";
          const isOpen = openId === preset.id;

          return (
            <div
              key={preset.id}
              className={cn(
                "flex flex-col rounded-xl border p-3.5 transition-colors",
                connected ? "border-emerald-500/35 bg-emerald-500/5" : "bg-background",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{preset.name}</p>
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                    {live?.handle || preset.mode}
                  </p>
                </div>
                {connected ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                    <Check className="size-3" />
                    Подключён
                  </span>
                ) : requested ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">
                    На подключении
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenId(isOpen ? null : preset.id);
                      setHandle("");
                      setErr(null);
                    }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium hover:bg-accent"
                  >
                    <Plus className="size-3" />
                    Подключить
                  </button>
                )}
              </div>

              {connected && (
                <div className="mt-3 flex items-center gap-3 border-t pt-2.5 font-mono text-[11px] text-muted-foreground">
                  <span>Постов: <strong className="text-foreground">{numFmt.format(live?.posts ?? 0)}</strong></span>
                  {typeof live?.clicks === "number" && (
                    <span>Переходов: <strong className="text-foreground">{numFmt.format(live.clicks)}</strong></span>
                  )}
                </div>
              )}

              {isOpen && !connected && (
                <div className="mt-3 space-y-2 border-t pt-3">
                  <p className="text-[11px] leading-relaxed text-muted-foreground">{preset.hint}</p>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={handle}
                      onChange={(e) => setHandle(e.target.value)}
                      placeholder={preset.placeholder}
                      className="h-8 min-w-0 flex-1 rounded-md border bg-card px-2.5 text-xs outline-none focus:border-ring"
                    />
                    <Button
                      type="button"
                      size="sm"
                      disabled={sending || !handle.trim()}
                      onClick={() => submitConnect(preset)}
                      className="h-8 px-2.5 text-xs"
                    >
                      {sending ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
                    </Button>
                  </div>
                  {err && <p className="text-[11px] text-destructive">{err}</p>}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <Sparkles className="size-3.5 shrink-0 text-brand" aria-hidden="true" />
        Уведомления о новых заявках с сайта и автопостинг в Telegram-каналы работают через единого бота @nikalimpbot без создания отдельных ботов под каждый проект.
      </p>
    </section>
  );
}
