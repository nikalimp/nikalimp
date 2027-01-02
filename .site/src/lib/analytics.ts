type Diagnostic = "booking_open" | "booking_external_click" | "click_phone" | "click_email" | "click_telegram";
export type AnalyticsGoal = Diagnostic | "lead_submit" | "booking_confirmed";

declare global {
  interface Window {
    __nkAnalytics?: {
      start: () => void;
      goal: (goal: AnalyticsGoal) => void;
      contactClick: (event: MouseEvent) => void;
    };
    __nkAnalyticsQueue?: AnalyticsGoal[];
  }
}

function hasConsent() {
  try {
    return document.cookie.split("; ").includes("nk_analytics=yes");
  } catch {
    return false;
  }
}

export function analyticsGoal(goal: AnalyticsGoal) {
  if (!hasConsent()) return;
  if (window.__nkAnalytics) {
    window.__nkAnalytics.goal(goal);
    return;
  }
  (window.__nkAnalyticsQueue ??= []).push(goal);
}

export function contactClick(event: MouseEvent) {
  window.__nkAnalytics?.contactClick(event);
}
