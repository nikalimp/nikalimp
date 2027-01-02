import { useId } from "react";
import { ArrowRight, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type HeroSiteFormProps = {
  className?: string;
  buttonLabel?: string;
  placeholder?: string;
  defaultValue?: string;
  animated?: boolean;
  compact?: boolean;
};

export function HeroSiteForm({
  className,
  buttonLabel = "Проверить сайт",
  placeholder = "example.ru",
  defaultValue,
  animated = true,
  compact = false,
}: HeroSiteFormProps) {
  const inputId = useId();

  return (
    <form
      action="https://cabinet.nikalimp.ru/#audit"
      method="get"
      className={cn(animated && "hero-in", "mt-7 w-full max-w-lg text-left", className)}
      style={animated ? { animationDelay: "360ms" } : undefined}
    >
      <div className={compact
        ? "flex items-center gap-2 rounded-full border bg-background p-1.5 pl-4 shadow-sm focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/30"
        : "flex flex-col gap-4 sm:flex-row sm:items-end"}>
        <div className={cn("min-w-0 flex-1", compact && "flex items-center gap-2")}>
          {compact && <Globe className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
          <label htmlFor={inputId} className={compact ? "sr-only" : "mb-1.5 block text-sm font-medium"}>
            {compact ? "Адрес вашего сайта" : "Адрес сайта"}
          </label>
          <input
            id={inputId}
            type="text"
            name="site"
            inputMode="url"
            autoComplete="url"
            autoCapitalize="none"
            spellCheck={false}
            required
            pattern={".*\\S.*"}
            placeholder={placeholder}
            defaultValue={defaultValue}
            className={cn(
              "min-w-0 placeholder:text-muted-foreground",
              compact
                ? "h-9 w-full flex-1 bg-transparent text-sm outline-none"
                : "h-11 w-full rounded-lg border bg-background px-3 text-base shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
            )}
          />
        </div>
        <Button type="submit" className={compact ? "h-9 shrink-0 rounded-full px-3.5 text-sm sm:px-5" : "h-11 shrink-0 rounded-lg px-4"}>
          {buttonLabel} <ArrowRight className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </form>
  );
}
