import { site } from "./site";

type Diagnostic = "booking_open" | "booking_external_click" | "click_phone" | "click_email" | "click_telegram";

export function analyticsGoal(goal: Diagnostic | "lead_submit" | "booking_confirmed") {
  try {
    if (!document.cookie.split("; ").includes("nk_analytics=yes")) return;
  } catch { return; }
  try {
    (window as unknown as { ym?: (...args: unknown[]) => void }).ym?.(site.metrikaId, "reachGoal", goal);
  } catch {}
  if (goal === "lead_submit" || goal === "booking_confirmed") return;
  try {
    const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("");
    void fetch("/api/verified-click.php", {
      method: "POST", keepalive: true, referrerPolicy: "no-referrer",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ goal, id, consent: true }),
    }).catch(() => {});
  } catch {}
}

export function contactClick(event: MouseEvent) {
  if (!event.isTrusted || !(event.target instanceof Element)) return;
  const link = event.target.closest("a[href]");
  if (!(link instanceof HTMLAnchorElement)) return;
  if (link.protocol === "tel:") analyticsGoal("click_phone");
  else if (link.protocol === "mailto:") analyticsGoal("click_email");
  else if (link.hostname === "calendar.notion.so") analyticsGoal("booking_external_click");
  else if (link.hostname === "t.me" && /^\/(nikalimp|nikitaa?alimpiev)\/?$/.test(link.pathname)) analyticsGoal("click_telegram");
}
