import { useId } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type HeroSiteFormProps = {
  className?: string;
  buttonLabel?: string;
  placeholder?: string;
  animated?: boolean;
  hint?: string;
};

export function HeroSiteForm({
  className,
  buttonLabel = "Проверить сайт",
  placeholder = "nikalimp.ru",
  animated = true,
  hint,
}: HeroSiteFormProps) {
  const hintId = useId();

  return (
    <form
      action="/account/#audit"
      method="get"
      className={cn(animated && "hero-in", "mt-7 w-full max-w-lg text-left", className)}
      style={animated ? { animationDelay: "360ms" } : undefined}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
        <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm font-medium">
          Адрес сайта
          <input
            type="text"
            name="site"
            inputMode="url"
            autoComplete="url"
            autoCapitalize="none"
            spellCheck={false}
            required
            pattern={".*\\S.*"}
            aria-describedby={hint ? hintId : undefined}
            placeholder={placeholder}
            className="h-11 min-w-0 rounded-lg border bg-background px-3 text-base font-normal shadow-sm placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          />
        </label>
        <Button type="submit" aria-describedby={hint ? hintId : undefined} className="h-11 shrink-0 rounded-lg px-4">
          {buttonLabel} <ArrowRight className="size-4" aria-hidden="true" />
        </Button>
      </div>
      {hint && <p id={hintId} className="mt-3 text-sm leading-relaxed text-muted-foreground">{hint}</p>}
    </form>
  );
}
