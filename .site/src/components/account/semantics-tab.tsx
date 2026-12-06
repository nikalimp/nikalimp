"use client";

import { useMemo } from "react";
import { SemanticsTool, type SemanticsProjectContext } from "@/components/semantics-tool";
import type { AccountProject, SeoReport } from "@/lib/account";
import { OrderButton } from "./order-banner";

export function SemanticsTab({
  project,
  report,
}: {
  project: AccountProject | null;
  report?: SeoReport | null;
}) {
  const projectContext = useMemo<SemanticsProjectContext | undefined>(() => {
    if (!project) return undefined;
    const map = new Map<string, { query: string; impressions: number }>();
    for (const s of report?.sources ?? []) {
      for (const q of s.queries ?? []) {
        const key = q.query.trim().toLowerCase();
        if (!key) continue;
        const prev = map.get(key);
        if (prev) prev.impressions += q.impressions;
        else map.set(key, { query: q.query.trim(), impressions: q.impressions });
      }
    }
    const queries = [...map.values()].sort((a, b) => b.impressions - a.impressions).slice(0, 100);
    return { id: project.id, host: project.host, name: project.name, queries };
  }, [project, report]);

  return (
    <div className="space-y-6">
      <SemanticsTool key={project?.id ?? 0} projectContext={projectContext} />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
        <p className="text-xs text-muted-foreground">
          Нужно полное семантическое ядро с кластеризацией и структурой страниц под ключ?
        </p>
        <OrderButton kind="semantics" label="Заказать сбор семантики" />
      </div>
    </div>
  );
}
