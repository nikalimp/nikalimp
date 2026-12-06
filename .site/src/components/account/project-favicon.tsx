"use client";

import { useState } from "react";
import { Globe } from "lucide-react";
import { cn } from "@/lib/utils";

export function ProjectFavicon({ host, className = "size-4" }: { host: string; className?: string }) {
  const [failed, setFailed] = useState(false);

  if (!host || failed) {
    return <Globe className={cn("shrink-0 text-muted-foreground", className)} aria-hidden="true" />;
  }

  return (
    <img
      src={`https://favicon.yandex.net/favicon/${host}`}
      alt=""
      width={16}
      height={16}
      onError={() => setFailed(true)}
      className={cn("shrink-0 rounded-xs", className)}
    />
  );
}
