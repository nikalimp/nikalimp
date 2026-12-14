"use client";

import { CalendarPlus } from "lucide-react";

type Props = {
  name: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  location: string;
  description: string;
  url: string;
  slug: string;
};

function toIcsDate(iso: string, addDays = 0): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + addDays));
  const yy = String(dt.getUTCFullYear()).padStart(4, "0");
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}${mm}${dd}`;
}

function escapeIcs(s: string): string {
  return s
    .replace(/\u00A0/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

export function EventIcsButton({ name, startDate, endDate, location, description, url, slug }: Props) {
  function handleDownload() {
    const dtStart = toIcsDate(startDate, 0);
    // В формате iCalendar DTEND для целодневного события — следующий день после окончания.
    const dtEnd = toIcsDate(endDate || startDate, 1);
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//NikAlimp//Events Calendar//RU",
      "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      `UID:${slug}@nikalimp.ru`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${dtStart}`,
      `DTEND;VALUE=DATE:${dtEnd}`,
      `SUMMARY:${escapeIcs(name)}`,
      `LOCATION:${escapeIcs(location)}`,
      `DESCRIPTION:${escapeIcs(`${description}\nПодробнее: ${url}`)}`,
      `URL:${url}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const blob = new Blob([lines], { type: "text/calendar;charset=utf-8" });
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = `${slug}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objectUrl);
  }

  return (
    <button
      type="button"
      onClick={handleDownload}
      className="inline-flex items-center gap-1.5 rounded-lg border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-brand/50 hover:text-brand"
    >
      <CalendarPlus className="size-3.5 text-brand" aria-hidden="true" />
      Добавить в календарь (.ics)
    </button>
  );
}
