"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";

export function HeroSiteForm() {
  const [site, setSite] = useState("");
  const router = useRouter();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const clean = site.trim();
    router.push(clean ? `/account/?site=${encodeURIComponent(clean)}` : "/account/");
  }

  return (
    <form onSubmit={submit} className="hero-in mt-7 flex w-full max-w-lg flex-col gap-2 sm:flex-row" style={{ animationDelay: "360ms" }}>
      <div className="relative flex-1">
        <Globe className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          placeholder="Введите адрес сайта (example.ru)"
          value={site}
          onChange={(e) => setSite(e.target.value)}
          aria-label="Адрес вашего сайта"
          className="h-11 w-full rounded-lg border bg-background pl-10 pr-3 text-sm shadow-xs outline-none transition-colors focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
        />
      </div>
      <Button type="submit" size="lg" className="h-11 shrink-0 px-5">
        Получить GEO-аудит <ArrowRight />
      </Button>
    </form>
  );
}
