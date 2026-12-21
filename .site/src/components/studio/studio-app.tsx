"use client";

// Студия в кабинете: разделы по адресу #studio/…, ссылку можно отправить коллеге (specs/studio.md §8).
// Права проверяет сервер (api/admin.php). Флаг studio из me только показывает пункт меню.
import { useCallback, useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { parseStudioRoute, studioGet, studioHash, StudioApiError, type StaffMember, type StudioRole, type StudioRoute, type StudioView } from "@/lib/studio";
import { StudioStrategy } from "./studio-strategy";
import { StudioFinance } from "./studio-finance";
import { StudioCalendar } from "./studio-calendar";
import { StudioCalls } from "./studio-calls";
import { StudioTasks } from "./studio-tasks";
import { StudioLeads } from "./studio-leads";
import { StudioSignals } from "./studio-signals";
import { StudioBoard } from "./studio-board";
import { StudioClient, StudioClients, StudioDeal, StudioJournal, StudioStages, StudioTaskStatuses, StudioTrash } from "./studio-pages";
import { ErrorState, Loading } from "./studio-shared";

type Who = { role: StudioRole; name: string; userId: number; staff: StaffMember[] };

// Разделы «Сделки», «Клиенты» и «Настройки» живут в левом меню кабинета (account-app.tsx).
// Здесь — только вкладки внутри «Настроек».
const SETTINGS_TABS: { view: StudioView; label: string; admin?: boolean }[] = [
  { view: "stages", label: "Этапы сделок" },
  { view: "task-statuses", label: "Статусы задач" },
  { view: "trash", label: "Корзина", admin: true },
  { view: "journal", label: "Журнал", admin: true },
];

function readRoute(): StudioRoute {
  return typeof window === "undefined" ? { view: "board", params: {} } : parseStudioRoute(window.location.hash);
}

export function StudioApp() {
  const [who, setWho] = useState<Who | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [route, setRoute] = useState<StudioRoute>(readRoute);

  const load = useCallback(() => {
    setError(null);
    studioGet<Who>("whoami").then(setWho).catch(setError);
  }, []);
  useEffect(load, [load]);

  useEffect(() => {
    const onHash = () => setRoute(readRoute());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const go = useCallback((next: StudioRoute) => {
    const hash = studioHash(next);
    if (window.location.hash !== hash) window.location.hash = hash;
    setRoute(next);
  }, []);

  const setParams = useCallback((params: Record<string, string>) => go({ view: route.view, params }), [go, route.view]);
  const onSearch = useCallback((q: string) => go({ view: "board", params: { q } }), [go]);

  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!who) return <Loading />;

  const isAdmin = who.role === "admin";
  const tabs = SETTINGS_TABS.filter((t) => !t.admin || isAdmin);
  const inSettings = SETTINGS_TABS.some((t) => t.view === route.view);
  const adminOnly = (route.view === "strategy" || route.view === "finance" || route.view === "trash" || route.view === "journal") && !isAdmin;

  return (
    <div className="space-y-5">
      {inSettings && tabs.length > 1 && (
      <nav className="flex gap-1 overflow-x-auto border-b" aria-label="Настройки Студии">
        {tabs.map((t) => (
          <a
            key={t.view}
            href={studioHash({ view: t.view, params: {} })}
            aria-current={route.view === t.view ? "page" : undefined}
            className={cn(
              "-mb-px shrink-0 border-b-2 px-3 py-2 text-sm transition-colors",
              route.view === t.view ? "border-brand font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </a>
        ))}
      </nav>
      )}

      {adminOnly ? (
        <ErrorState error={new StudioApiError("Раздел доступен только администратору", 403)} />
      ) : route.view === "strategy" ? (
        <StudioStrategy staff={who.staff} />
      ) : route.view === "finance" ? (
        <StudioFinance />
      ) : route.view === "calendar" ? (
        <StudioCalendar admin={isAdmin} staff={who.staff} />
      ) : route.view === "calls" ? (
        <StudioCalls key={studioHash(route)} admin={isAdmin} staff={who.staff} userId={who.userId} params={route.params} />
      ) : route.view === "tasks" ? (
        <StudioTasks key={studioHash(route)} staff={who.staff} userId={who.userId} params={route.params} />
      ) : route.view === "leads" ? (
        <StudioLeads onOpenDeal={(id) => go({ view: "deal", id, params: {} })} />
      ) : route.view === "signals" ? (
        <StudioSignals onOpenDeal={(id) => go({ view: "deal", id, params: {} })} />
      ) : route.view === "board" ? (
        <StudioBoard q={route.params.q ?? ""} onSearch={onSearch} onOpenDeal={(id) => go({ view: "deal", id, params: {} })} />
      ) : route.view === "deal" && route.id ? (
        <StudioDeal
          key={route.id}
          id={route.id}
          role={who.role}
          staff={who.staff}
          onOpenClient={(id) => go({ view: "client", id, params: {} })}
          onBack={() => go({ view: "board", params: {} })}
        />
      ) : route.view === "clients" ? (
        <StudioClients params={route.params} onParams={setParams} onOpenClient={(id) => go({ view: "client", id, params: {} })} />
      ) : route.view === "client" && route.id ? (
        <StudioClient
          key={route.id}
          id={route.id}
          role={who.role}
          staff={who.staff}
          onOpenDeal={(id) => go({ view: "deal", id, params: {} })}
          onBack={() => go({ view: "clients", params: {} })}
        />
      ) : route.view === "stages" ? (
        <StudioStages />
      ) : route.view === "task-statuses" ? (
        <StudioTaskStatuses />
      ) : route.view === "trash" ? (
        <StudioTrash />
      ) : (
        <StudioJournal params={route.params} onParams={setParams} />
      )}
    </div>
  );
}
