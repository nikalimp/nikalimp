"use client";

import { leadSource } from "@/lib/lead-source";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Calendar, Check, Clock, Download, Globe, Loader2, Video, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

type DaySlot = { date: string; dow: number; slots: string[] };

const inputCls = "h-9 w-full rounded-md border bg-background px-3 text-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40";

const DOW = ["", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

function fmtDayShort(iso: string) {
  try {
    const d = new Date(`${iso}T12:00:00`);
    return d.toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
  } catch {
    return iso;
  }
}

function fmtDayFull(iso: string) {
  try {
    const d = new Date(`${iso}T12:00:00`);
    return d.toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" });
  } catch {
    return iso;
  }
}

function downloadIcs(date: string, slot: string) {
  const [y, m, d] = date.split("-");
  const [hh, mm] = slot.split(":");
  const start = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d), Number(hh) - 3, Number(mm)));
  const end = new Date(start.getTime() + 30 * 60 * 1000);
  const stamp = (dt: Date) => dt.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//nikalimp.ru//Booking//RU",
    "BEGIN:VEVENT",
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    "SUMMARY:Онлайн-консультация — NikAlimp",
    "DESCRIPTION:Разбор сайта, SEO/GEO и плана роста. Связь в Telegram: @nikitaaalimpiev",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `nikalimp-consultation-${date}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}


export function ConsultationModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [days, setDays] = useState<DaySlot[]>([]);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedSlot, setSelectedSlot] = useState("");
  const [name, setName] = useState("");
  const [telegram, setTelegram] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ date: string; slot: string; email: string; invite: boolean } | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setError("");
    setUnavailable(false);
    fetch("/api/booking.php?a=slots&days=12")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        const list: DaySlot[] = Array.isArray(d.days) ? d.days : [];
        if (!list.length) setUnavailable(true);
        setDays(list);
        setSelectedDate((cur) => (list.some((x) => x.date === cur) ? cur : list[0]?.date ?? ""));
      })
      // Календарь недоступен: не показываем выдуманные слоты, предлагаем Telegram
      .catch(() => setUnavailable(true))
      .finally(() => setLoading(false));
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  const activeDay = days.find((d) => d.date === selectedDate) ?? days[0];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!selectedDate || !selectedSlot) {
      setError("Выберите дату и время созвона.");
      return;
    }
    if (!name.trim()) {
      setError("Укажите имя.");
      return;
    }
    if (!/^@?[A-Za-z][A-Za-z0-9_]{4,31}$/.test(telegram.trim().replace(/^(https?:\/\/)?(t|telegram)\.me\//i, ""))) {
      setError("Укажите Telegram в формате @username.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Укажите почту — на неё придёт приглашение на встречу.");
      return;
    }
    if (!consent) {
      setError("Отметьте согласие на обработку персональных данных.");
      return;
    }
    setBusy(true);
    try {
      const r = await fetch("/api/booking.php?a=book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...leadSource(),
          date: selectedDate,
          slot: selectedSlot,
          name: name.trim(),
          telegram: telegram.trim(),
          email: email.trim(),
          topic: topic.trim(),
          consent: true,
        }),
      });
      const d = await r.json().catch(() => ({ error: "Сервер бронирования не ответил" }));
      if (!r.ok || !d.ok) throw new Error(d.error || "Не удалось забронировать время");
      setDone({ date: selectedDate, slot: selectedSlot, email: email.trim(), invite: Boolean(d.invite) });
      try {
        (window as unknown as { ym?: (...a: unknown[]) => void }).ym?.(site.metrikaId, "reachGoal", "lead");
      } catch {}
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Запись на онлайн-консультацию"
        className="relative max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-2xl border bg-background shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть окно"
          className="absolute right-3 top-3 z-10 inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <X className="size-4" />
        </button>

        <div className="grid md:grid-cols-[0.82fr_1.18fr]">
          {/* Левая панель в стиле Notion Calendar */}
          <div className="border-b bg-card p-6 md:border-b-0 md:border-r">
            <div className="flex items-center gap-2.5">
              <img src="/avatar.webp" alt={site.person} width={36} height={36} className="size-9 rounded-full object-cover" />
              <div>
                <p className="text-xs text-muted-foreground">{site.person}</p>
                <p className="text-sm font-semibold">Онлайн-консультация</p>
              </div>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
              Разберём ваш сайт или идею нового проекта, посмотрим точки роста в поиске и нейросетях и наметим план действий.
            </p>

            <ul className="mt-5 space-y-2.5 text-xs text-muted-foreground">
              <li className="flex items-center gap-2">
                <Clock className="size-3.5 text-brand" /> 30 минут
              </li>
              <li className="flex items-center gap-2">
                <Video className="size-3.5 text-brand" /> Google Meet, приглашение придёт на почту
              </li>
              <li className="flex items-center gap-2">
                <Globe className="size-3.5 text-brand" /> Часовой пояс: МСК (UTC+3)
              </li>
            </ul>

            {selectedDate && selectedSlot && (
              <div className="mt-6 rounded-lg border border-brand/30 bg-brand-bg/50 p-3 text-xs">
                <p className="font-medium text-foreground">Выбранный слот</p>
                <p className="mt-0.5 capitalize text-muted-foreground">
                  {fmtDayFull(selectedDate)}, {selectedSlot} МСК
                </p>
              </div>
            )}
          </div>

          {/* Правая панель: выбор даты, слота и подтверждение */}
          <div className="p-6">
            {done ? (
              <div className="flex h-full flex-col items-center justify-center space-y-4 py-8 text-center">
                <span className="flex size-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <Check className="size-6" />
                </span>
                <div>
                  <h3 className="text-lg font-semibold">Время забронировано</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Жду вас {fmtDayFull(done.date)} в {done.slot} МСК.{" "}
                    {done.invite
                      ? <>Приглашение со ссылкой на Google Meet отправили на {done.email}.</>
                      : <>Ссылку на встречу пришлю на {done.email} и в Telegram.</>}
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2 pt-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => downloadIcs(done.date, done.slot)}>
                    <Download className="size-3.5" /> Добавить в календарь (.ics)
                  </Button>
                  <Button type="button" size="sm" onClick={onClose}>
                    Готово
                  </Button>
                </div>
              </div>
            ) : unavailable ? (
              <div className="flex min-h-[280px] flex-col items-center justify-center gap-3 text-center">
                <p className="text-sm font-medium">Не получилось загрузить свободное время</p>
                <p className="max-w-xs text-xs text-muted-foreground">Напишите в Telegram — подберём удобный слот вручную.</p>
                <Button asChild size="sm"><a href={site.telegram} target="_blank" rel="noopener">Написать в Telegram</a></Button>
              </div>
            ) : loading ? (
              <div className="flex min-h-[280px] items-center justify-center">
                <Loader2 className="size-5 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-4">
                <div>
                  <p className="mb-2 text-xs font-medium text-muted-foreground">1. Выберите день</p>
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                    {days.slice(0, 8).map((d) => (
                      <button
                        key={d.date}
                        type="button"
                        onClick={() => {
                          setSelectedDate(d.date);
                          setSelectedSlot("");
                        }}
                        className={cn(
                          "rounded-lg border px-2 py-2 text-center text-xs transition-colors",
                          activeDay?.date === d.date
                            ? "border-brand bg-brand-bg/70 font-medium text-foreground"
                            : "bg-card text-muted-foreground hover:bg-accent hover:text-foreground",
                        )}
                      >
                        <span className="block text-[10px] uppercase">{DOW[d.dow]}</span>
                        <span className="mt-0.5 block">{fmtDayShort(d.date)}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {activeDay && (
                  <div>
                    <p className="mb-2 text-xs font-medium text-muted-foreground">2. Выберите время (МСК)</p>
                    <div className="grid grid-cols-4 gap-1.5">
                      {activeDay.slots.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setSelectedSlot(s)}
                          className={cn(
                            "rounded-md border py-1.5 font-mono text-xs transition-colors",
                            selectedSlot === s
                              ? "border-brand bg-brand text-white"
                              : "bg-background text-foreground hover:border-brand/60 hover:bg-accent",
                          )}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <input
                  type="text"
                  name="name"
                  autoComplete="name"
                  aria-label="Ваше имя"
                  placeholder="Ваше имя"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={inputCls}
                />
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <input
                    type="text"
                    name="telegram"
                    autoComplete="off"
                    aria-label="Telegram"
                    placeholder="Telegram, @username"
                    value={telegram}
                    onChange={(e) => setTelegram(e.target.value)}
                    className={inputCls}
                  />
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    inputMode="email"
                    aria-label="Почта для приглашения"
                    placeholder="Почта — пришлём приглашение"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={inputCls}
                  />
                </div>

                <input
                  type="text"
                  aria-label="Сайт или задача"
                  placeholder="Ссылка на сайт или коротко о задаче (необязательно)"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className={inputCls}
                />

                <label className="flex cursor-pointer items-start gap-2 text-[11px] leading-relaxed text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 size-3.5 accent-brand"
                  />
                  <span>
                    Соглашаюсь с{" "}
                    <Link href="/privacy-policy/" target="_blank" className="text-foreground underline">
                      политикой
                    </Link>{" "}
                    и{" "}
                    <Link href="/consent/" target="_blank" className="text-foreground underline">
                      обработкой ПДн
                    </Link>
                    .
                  </span>
                </label>

                {error && (
                  <p className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400" role="alert">
                    {error}
                  </p>
                )}

                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? <Loader2 className="size-4 animate-spin" /> : <Calendar className="size-4" />}
                  Забронировать разбор
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function ConsultationBanner() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="flex flex-col items-center gap-6 rounded-2xl border border-brand/30 bg-brand-bg/50 p-6 text-center sm:p-10">
        <div className="max-w-xl space-y-2">
          <p className="font-mono text-xs uppercase tracking-wider text-brand">Онлайн-консультация · 30 минут</p>
          <h3 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Разберём ваш сайт и точки роста в нейросетях
          </h3>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Выберите удобный день и слот в календаре — без лишней переписки. Созвонимся в Google Meet или Telegram, покажем слабые места сайта, план работ и смету.
          </p>
        </div>
        <Button type="button" size="lg" className="h-auto min-h-11 max-w-full whitespace-normal py-2.5" onClick={() => setOpen(true)}>
          <Calendar className="size-4" aria-hidden="true" />
          Получить план и смету за 30 мин
        </Button>
      </div>
      <ConsultationModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}

// Кнопка, которая открывает форму записи (шапка, мобильное меню)
export function ConsultationButton({ children, ...props }: React.ComponentProps<typeof Button>) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        {...props}
        onClick={() => {
          setOpen(true);
          try {
            (window as unknown as { ym?: (...a: unknown[]) => void }).ym?.(site.metrikaId, "reachGoal", "click_booking", { page: location.pathname });
          } catch {}
        }}
      >
        {children}
      </Button>
      <ConsultationModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
