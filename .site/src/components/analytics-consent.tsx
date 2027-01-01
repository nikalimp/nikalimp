"use client";

import { useEffect, useState } from "react";
import { contactClick } from "@/lib/analytics";
import { Button } from "./ui/button";

export function AnalyticsConsent() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setOpen(!/(?:^|; )nk_analytics=(yes|no)(?:;|$)/.test(document.cookie));
    document.addEventListener("click", contactClick, true);
    return () => document.removeEventListener("click", contactClick, true);
  }, []);

  function choose(accept: boolean) {
    const wasActive = document.cookie.split("; ").includes("nk_analytics=yes");
    document.cookie = `nk_analytics=${accept ? "yes" : "no"}; Path=/; Secure; SameSite=Lax; Max-Age=15552000`;
    setOpen(false);
    if (accept) window.dispatchEvent(new Event("analytics-accepted"));
    else {
      try { localStorage.removeItem("nikalimp.lead-source.v1"); } catch {}
      if (wasActive) location.reload();
    }
  }

  return <>
    <button type="button" className="hover:text-foreground" onClick={() => setOpen(true)}>Настройки аналитики</button>
    {open && <aside aria-label="Настройки аналитики" className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-md rounded-xl border bg-background p-4 text-sm text-foreground shadow-lg">
      <p>Разрешите использовать Яндекс Метрику и файлы cookie для анализа переходов и кликов? <a href="/privacy-policy/" className="underline">Как это работает</a></p>
      <div className="mt-3 flex gap-3">
        <Button type="button" variant="outline" onClick={() => choose(false)}>Отказаться</Button>
        <Button type="button" onClick={() => choose(true)}>Разрешить</Button>
      </div>
    </aside>}
  </>;
}
