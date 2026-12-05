"use client";

import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BarChart3,
  Calendar,
  FolderKanban,
  Loader2,
  LogOut,
  Menu,
  Newspaper,
  SearchCheck,
  Radar,
  X,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { LoginView } from "./login-view";
import { OnboardingView } from "./onboarding-view";
import { AnalyticsTab } from "./analytics-tab";
import { AuditTab } from "./audit-tab";
import { BlogTab, CollectionsTab, NewsTab } from "./content-tabs";
import { AccountCart } from "./account-cart";
import { CollectionCards } from "./collection-cards";
import { GeoWorkspace } from "./geo-workspace";
import { ProfileTab } from "./profile-tab";
import { ProjectSwitcher } from "./project-switcher";
import {
  accGet,
  accPost,
  avatarUrl,
  displayName,
  initials,
  normalizeAccountSnapshot,
  type AccessInfo,
  type AccountProject,
  type AccountSnapshot,
  type AccountSnapshotResponse,
  type AccountTab,
  type AccountUser,
  type OnboardingData,
} from "@/lib/account";
import { cn } from "@/lib/utils";

type NavItem = { id: AccountTab; label: string; icon: React.ComponentType<{ className?: string }> };

const NAV: NavItem[] = [
  { id: "analytics", label: "Аналитика", icon: BarChart3 },
  { id: "audit", label: "Аудит сайта", icon: SearchCheck },
  { id: "geo", label: "GEO-замеры", icon: Radar },
  { id: "collections", label: "Коллекции", icon: FolderKanban },
  { id: "news", label: "Новости", icon: Newspaper },
  { id: "blog", label: "Блог", icon: Calendar },
];

const VALID_TABS = new Set<string>([...NAV.map((n) => n.id), "profile"]);

function readHashTab(): AccountTab {
  if (typeof window === "undefined") return "analytics";
  const h = window.location.hash.replace(/^#/, "");
  return VALID_TABS.has(h) ? (h as AccountTab) : "analytics";
}

function siteHost(site: string) {
  if (!site) return "";
  try {
    return new URL(site.includes("://") ? site : `https://${site}`).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function initialProjectId(projects: AccountProject[], requestedSite: string) {
  const host = siteHost(requestedSite);
  return (host ? projects.find((project) => project.host === host)?.id : undefined) ?? projects[0]?.id ?? null;
}

function readTgInitData(): string {
  if (typeof window === "undefined") return "";
  try {
    const hash = window.location.hash.replace(/^#/, "");
    const params = new URLSearchParams(hash);
    const fromHash = params.get("tgWebAppData");
    if (fromHash) return fromHash;
    const w = window as unknown as { Telegram?: { WebApp?: { initData?: string } } };
    return w.Telegram?.WebApp?.initData || "";
  } catch {
    return "";
  }
}

function notifyTgReady() {
  if (typeof window === "undefined") return;
  try {
    const w = window as unknown as {
      TelegramWebviewProxy?: { postEvent?: (e: string, d: string) => void };
      external?: { notify?: (s: string) => void };
    };
    for (const ev of ["web_app_ready", "web_app_expand"]) {
      if (w.TelegramWebviewProxy?.postEvent) w.TelegramWebviewProxy.postEvent(ev, "");
      else if (w.external?.notify) w.external.notify(JSON.stringify({ eventType: ev, eventData: "" }));
      else if (window.parent && window.parent !== window) {
        window.parent.postMessage(JSON.stringify({ eventType: ev, eventData: "" }), "*");
      }
    }
  } catch {
    // ignore outside Telegram
  }
}

class AccountErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto max-w-md space-y-4 py-16 text-center">
          <h1 className="text-xl font-semibold">Не удалось открыть личный кабинет</h1>
          <p className="text-sm text-muted-foreground">
            Обновите страницу или вернитесь на главную. Если ошибка повторится — напишите нам в Telegram.
          </p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              Обновить
            </button>
            <Link
              href="/"
              className="inline-flex h-10 items-center justify-center rounded-md border bg-background px-4 text-sm font-medium hover:bg-accent"
            >
              На главную
            </Link>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function AccountApp({ categories }: { categories: Record<string, string> }) {
  return (
    <AccountErrorBoundary>
      <AccountAppInner categories={categories} />
    </AccountErrorBoundary>
  );
}

function AccountAppInner({ categories }: { categories: Record<string, string> }) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<AccountUser | null>(null);
  const [bot, setBot] = useState("nikalimpbot");
  const [access, setAccess] = useState<AccessInfo>({});
  const [projects, setProjects] = useState<AccountProject[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<number | null>(null);
  const [snapshot, setSnapshot] = useState<AccountSnapshot | null>(null);
  const [roadmap, setRoadmap] = useState<Record<string, boolean>>({});
  const [tab, setTab] = useState<AccountTab>("analytics");
  const [mobileNav, setMobileNav] = useState(false);
  const [requestedSite, setRequestedSite] = useState("");

  const dataRequest = useRef(0);

  async function loadProjectData(projectId: number | null) {
    const requestId = ++dataRequest.current;
    setSnapshot(null);
    setRoadmap({});
    try {
      const res = await accGet<{ snapshot: AccountSnapshotResponse | null; roadmap?: Record<string, boolean> }>(
        "data",
        projectId ? { project_id: projectId } : undefined,
      );
      if (dataRequest.current !== requestId) return;
      setSnapshot(normalizeAccountSnapshot(res.snapshot));
      setRoadmap(res.roadmap ?? {});
    } catch {
      if (dataRequest.current !== requestId) return;
      setSnapshot(null);
      setRoadmap({});
    }
  }

  useEffect(() => {
    const site = new URLSearchParams(window.location.search).get("site")?.trim() ?? "";
    setRequestedSite(site);
    setTab(window.location.hash ? readHashTab() : site ? "audit" : "analytics");
    if (readTgInitData()) notifyTgReady();
    const onHash = () => setTab(readHashTab());
    window.addEventListener("hashchange", onHash);

    accGet<{ user: AccountUser | null; bot?: string; access?: AccessInfo; projects?: AccountProject[] }>("me")
      .then(async (res) => {
        if (res.bot) setBot(res.bot);
        if (res.access) setAccess(res.access);
        if (res.user) {
          setUser(res.user);
          const list = res.projects ?? [];
          setProjects(list);
          const firstId = initialProjectId(list, site);
          setActiveProjectId(firstId);
          loadProjectData(firstId);
          return;
        }
        // Автовход в Telegram Mini App по initData из URL-хэша (без внешних скриптов telegram.org)
        const initData = readTgInitData();
        if (initData) {
          try {
            const tma = await accPost<{ user: AccountUser; projects?: AccountProject[]; access?: AccessInfo }>("tg_webapp_login", { initData });
            if (tma.access) setAccess(tma.access);
            setUser(tma.user);
            const list = tma.projects ?? [];
            setProjects(list);
            const firstId = initialProjectId(list, site);
            setActiveProjectId(firstId);
            loadProjectData(firstId);
            return;
          } catch {
            // fallback на обычный вход
          }
        }
        setUser(null);
      })
      .catch(() => setUser(null))
      .finally(() => setLoading(false));

    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  function selectTab(next: AccountTab) {
    setTab(next);
    setMobileNav(false);
    if (typeof window !== "undefined") {
      try {
        window.history.replaceState(null, "", `#${next}`);
      } catch {
        // ignore in restricted WebViews / Private mode
      }
    }
  }

  function handleSelectProject(id: number) {
    setRequestedSite("");
    setActiveProjectId(id);
    loadProjectData(id);
  }

  function handleProjectsChange(list: AccountProject[], selectId?: number) {
    setRequestedSite("");
    setProjects(list);
    const nextId = selectId ?? list[0]?.id ?? null;
    setActiveProjectId(nextId);
    loadProjectData(nextId);
  }

  async function handleLogout() {
    try {
      await accPost("logout");
    } catch {
      // ignore
    }
    dataRequest.current++;
    setUser(null);
    setProjects([]);
    setActiveProjectId(null);
    setSnapshot(null);
  }

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!user) {
    return (
      <LoginView
        bot={bot}
        requestedSite={requestedSite}
        onLogin={(u) => {
          setUser(u);
          accGet<{ projects?: AccountProject[] }>("projects")
            .then((r) => {
              const list = Array.isArray(r.projects) ? r.projects : [];
              setProjects(list);
              const firstId = initialProjectId(list, requestedSite);
              setActiveProjectId(firstId);
              loadProjectData(firstId);
            })
            .catch(() => loadProjectData(null));
        }}
      />
    );
  }

  if (!user.onboardedAt) {
    return (
      <OnboardingView
        user={user}
        requestedSite={requestedSite}
        onDone={(data: OnboardingData, updatedProjects?: AccountProject[]) => {
          setRequestedSite("");
          setUser({ ...user, onboarding: data, onboardedAt: new Date().toISOString() });
          if (updatedProjects) {
            setProjects(updatedProjects);
            const firstId = updatedProjects[0]?.id ?? null;
            setActiveProjectId(firstId);
            loadProjectData(firstId);
          }
          selectTab(data.goal === "audit" ? "audit" : "analytics");
        }}
      />
    );
  }

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? null;
  const siteToAdd = siteHost(requestedSite) === activeProject?.host ? "" : requestedSite;
  const pageTitle = tab === "profile" ? "Профиль" : (NAV.find((n) => n.id === tab)?.label ?? "Аналитика");
  const img = avatarUrl(user);

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center gap-2 border-b px-3">
        <ProjectSwitcher
          projects={projects}
          categories={categories}
          activeId={activeProject?.id ?? null}
          limit={user.projectLimit ?? 2}
          suggestedUrl={siteToAdd}
          onSelect={handleSelectProject}
          onProjectsChange={handleProjectsChange}
          onCategoryChange={(id, category) => setProjects((list) => list.map((project) => project.id === id ? { ...project, category } : project))}
        />
        <button
          type="button"
          onClick={() => setMobileNav(false)}
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-md hover:bg-accent md:hidden"
          aria-label="Закрыть меню"
        >
          <X className="size-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Разделы кабинета">
        {NAV.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => selectTab(item.id)}
            className={cn(
              "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors",
              tab === item.id
                ? "bg-accent font-medium text-foreground"
                : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
            )}
          >
            <item.icon className={cn("size-4 shrink-0", tab === item.id ? "text-brand" : "text-muted-foreground")} />
            {item.label}
          </button>
        ))}
      </nav>

      <div className="border-t p-3 space-y-1">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-md px-2.5 py-2 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Вернуться на сайт
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <LogOut className="size-3.5" />
          Выйти
        </button>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex bg-background text-foreground">
      <AccountCart key={user.id} projectId={activeProject?.id ?? 0}>
      <aside className="hidden w-64 shrink-0 border-r bg-card md:block">{sidebarContent}</aside>

      {mobileNav && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileNav(false)} />
          <aside className="relative z-10 w-64 max-w-[82vw] border-r bg-card shadow-xl">{sidebarContent}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b bg-background/90 px-4 backdrop-blur md:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileNav(true)}
              className="inline-flex size-8 items-center justify-center rounded-md hover:bg-accent md:hidden"
              aria-label="Открыть меню"
            >
              <Menu className="size-4" />
            </button>
            <h1 className="truncate text-base font-semibold">{pageTitle}</h1>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => selectTab("profile")}
              className={cn(
                "flex items-center gap-2 rounded-full border py-1 pl-1 pr-2.5 text-xs font-medium transition-colors hover:bg-accent",
                tab === "profile" ? "border-brand bg-brand-bg/50" : "bg-card",
              )}
            >
              {img ? (
                <img src={img} alt="" className="size-6 rounded-full object-cover" />
              ) : (
                <span className="flex size-6 items-center justify-center rounded-full bg-muted text-[10px] font-semibold">
                  {initials(user)}
                </span>
              )}
              <span className="hidden max-w-[140px] truncate sm:inline">{displayName(user)}</span>
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-4 pb-32 md:p-6 md:pb-32">
          <div className="mx-auto max-w-5xl">
            {tab === "analytics" && (
              <AnalyticsTab
                key={activeProject?.id ?? 0}
                report={snapshot?.analytics}
                access={access}
                site={activeProject?.host}
                projectName={activeProject?.name}
                projectId={activeProject?.id ?? 0}
                roadmap={roadmap}
                activity={snapshot?.activity}
                collectionsReady={Boolean(snapshot?.collections?.length)}
                blogReady={Boolean(snapshot?.blog?.length)}
                onAudit={() => selectTab("audit")}
                onRoadmapChange={setRoadmap}
              />
            )}
            {tab === "audit" && (
              <AuditTab
                key={activeProject?.id ?? 0}
                categories={categories}
                project={activeProject}
                requestedSite={siteToAdd}
                onProjectAdded={handleProjectsChange}
              />
            )}
            {tab === "geo" && <GeoWorkspace project={activeProject} />}
            {tab === "collections" && (
              <div className="space-y-6">
                <CollectionCards category={activeProject?.category} />
                {Boolean(snapshot?.collections?.length) && <CollectionsTab items={snapshot?.collections} />}
              </div>
            )}
            {tab === "news" && <NewsTab items={snapshot?.news} />}
            {tab === "blog" && <BlogTab items={snapshot?.blog} site={activeProject?.host} />}
            {tab === "profile" && (
              <ProfileTab
                user={user}
                onUpdate={(patch) => setUser((prev) => (prev ? { ...prev, ...patch } : prev))}
                onLogout={handleLogout}
              />
            )}
          </div>
        </div>
      </div>
      </AccountCart>
    </div>
  );
}
