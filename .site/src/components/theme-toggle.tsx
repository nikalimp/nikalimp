"use client";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

export function ThemeToggle({ className, showLabel = false }: { className?: string; showLabel?: boolean } = {}) {
  function toggle() {
    const d = document.documentElement.classList.toggle("dark");
    try { localStorage.setItem("theme", d ? "dark" : "light"); } catch {}
  }
  return (
    <button type="button" onClick={toggle} aria-label="Сменить тему" className={className ?? "inline-flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"}>
      <Sun className={cn(showLabel ? "size-3.5" : "size-4", "dark:hidden")} />
      <Moon className={cn(showLabel ? "size-3.5" : "size-4", "hidden dark:block")} />
      {showLabel && "Тема"}
    </button>
  );
}
