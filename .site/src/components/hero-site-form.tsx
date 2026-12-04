"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type HeroSiteFormProps = {
  className?: string;
  buttonLabel?: string;
  placeholder?: string;
  animated?: boolean;
};

export function HeroSiteForm({
  className,
  buttonLabel = "Получить аудит",
  placeholder = "nikalimp.ru",
  animated = true,
}: HeroSiteFormProps) {
  const [site, setSite] = useState("");
  const router = useRouter();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const clean = site.trim();
    router.push(clean ? `/account/?site=${encodeURIComponent(clean)}` : "/account/");
  }

  return (
    <form
      onSubmit={submit}
      className={cn(animated && "hero-in", "mt-7 w-full max-w-lg", className)}
      style={animated ? { animationDelay: "360ms" } : undefined}
    >
      <div className="flex items-center gap-2 rounded-full border bg-background p-1.5 pl-4 shadow-sm transition-[border-color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/30">
        <Globe className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <input
          type="text"
          placeholder={placeholder}
          value={site}
          onChange={(e) => setSite(e.target.value)}
          aria-label="Адрес вашего сайта"
          className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
        <Button type="submit" className="h-9 shrink-0 rounded-full px-3.5 text-sm sm:px-5">
          {buttonLabel} <ArrowRight className="size-4" />
        </Button>
      </div>
    </form>
  );
}
