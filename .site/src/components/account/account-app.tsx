"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BarChart3,
  Bot,
  Calendar,
  FileSpreadsheet,
  FolderKanban,
  Loader2,
  LogOut,
  Menu,
  Newspaper,
  SearchCheck,
  User,
  X,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { LoginView } from "./login-view";
import { OnboardingView } from "./onboarding-view";
import { AnalyticsTab } from "./analytics-tab";
import { AuditTab } from "./audit-tab";
import { GeoTab } from "./geo-tab";
import { SemanticsTab } from "./semantics-tab";
import { BlogTab, CollectionsTab, NewsTab } from "./content-tabs";
import { ProfileTab } from "./profile-tab";
import {
  accGet,
  accPost,
  avatarUrl,
  displayName,
  initials,
  type AccessInfo,
  type AccountSnapshot,
  type AccountTab,
  type AccountUser,
  type OnboardingData,
} from "@/lib/account";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

type NavItem = { id: AccountTab; label: string; icon: React.ComponentType<{ className?: string }>; group: "main" | "tools" | "content" | "account" };

const NAV: NavItem[] = [
  { id: "analytics", label: "Аналитика", icon: BarChart3, group: "main" },
  { id: "audit", label: "Аудит сайта", icon: SearchCheck, group: "tools" },
  { id: "geo", label: "GEO-экспресс", icon: Bot, group: "tools" },
  { id: "semantics", label: "Семантика", icon: FileSpreadsheet, group: "tools" },
  { id: "collections", label: "Коллекции", icon: FolderKanban, group: "content" },
  { id: "news", label: "Новости", icon: Newspaper, group: "content" },
  { id: "blog", label: "Блог", icon: Calendar, group: "content" },
  { id: "profile", label: "Профиль", icon: User, group: "account" },
];

const GROUP_LABELS: Record<NavItem["group"], string> = {
  main: "Обзор",
  tools: "Инструменты",
  content: "Контент",
  account: "Настройки",
};

const VALID_TABS = new Set<string>(NAV.map((n) => n.id));

function readHashTab(): AccountTab {
  if (typeof window === "undefined") return "analytics";
  const h = window.location.hash.replace(/^#/, "");
  return VALID_TABS.has(h) ? (h as AccountTab) : "analytics";
}

export function AccountApp() {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<AccountUser | null>(null);
  const [bot, setBot] = useState("nikalimpbot");
  const [access, setAccess] = useState<AccessInfo>({});
  const [snapshot, setSnapshot] = useState<AccountSnapshot | null>(null);
  const [tab, setTab] = useState<AccountTab>("analytics");
  const [auditMode, setAuditMode] = useState<"seo" | "geo" | "site">("seo");
  const [mobileNav, setMobileNav] = useState(false);

  async function loadSnapshot() {
    try {
      const res = await accGet<{ snapshot: AccountSnapshot | null }>("data");
      setSnapshot(res.snapshot);
    } catch {
      setSnapshot(null);
    }
  }

  useEffect(() => {
    setTab(readHashTab());
    const onHash = () => setTab(readHashTab());
    window.addEventListener("hashchange", onHash);

    accGet<{ user: AccountUser | null; bot?: string; access?: AccessInfo }>("me")
      .then((res) => {
        if (res.bot) setBot(res.bot);
        if (res.access) setAccess(res.access);
        setUser(res.user);
        if (res.user) loadSnapshot();
      })
      .catch(() => setUser(null))
      .finally(() => setLoading(false));

    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  function selectTab(next: AccountTab) {
    setTab(next);
    setMobileNav(false);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `#${next}`);
    }
  }

  async function handleLogout() {
    try {
      await accPost("logout");
    } catch {
      // ignore
    }
    setUser(null);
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
        onLogin={(u) => {
          setUser(u);
          loadSnapshot();
        }}
      />
    );
  }

  if (!user.onboardedAt) {
    return (
      <OnboardingView
        user={user}
        onDone={(data: OnboardingData) => {
          setUser({ ...user, onboarding: data, onboardedAt: new Date().toISOString() });
          selectTab(data.goal === "audit" ? "audit" : "analytics");
        }}
      />
    );
  }

  const activeNav = NAV.find((n) => n.id === tab) ?? NAV[0];
  const userSite = snapshot?.site || (user.onboarding?.goal === "audit" ? user.onboarding.site : "");
  const img = avatarUrl(user);

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center justify-between border-b px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <img src="/avatar.webp" alt={site.person} width={24} height={24} className="size-6 rounded-full object-cover" />
          <span className="text-sm">{site.name}</span>
          <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-normal text-muted-foreground">ЛК</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileNav(false)}
          className="inline-flex size-8 items-center justify-center rounded-md hover:bg-accent md:hidden"
          aria-label="Закрыть меню"
        >
          <X className="size-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Разделы кабинета">
        {(["main", "tools", "content", "account"] as NavItem["group"][]).map((group) => (
          <div key={group} className="space-y-1">
            <p className="px-2.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              {GROUP_LABELS[group]}
            </p>
            {NAV.filter((n) => n.group === group).map((item) => (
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
          </div>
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
      {/* Десктопный сайдбар */}
      <aside className="hidden w-60 shrink-0 border-r bg-card md:block">{sidebarContent}</aside>

      {/* Мобильный сайдбар */}
      {mobileNav && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileNav(false)} />
          <aside className="relative z-10 w-64 max-w-[80vw] border-r bg-card shadow-xl">{sidebarContent}</aside>
        </div>
      )}

      {/* Основная область */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b bg-background/90 px-4 backdrop-blur md:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNav(true)}
              className="inline-flex size-8 items-center justify-center rounded-md hover:bg-accent md:hidden"
              aria-label="Открыть меню"
            >
              <Menu className="size-4" />
            </button>
            <h1 className="truncate text-base font-semibold">{activeNav.label}</h1>
            {userSite && (
              <span className="hidden truncate rounded-md border bg-muted/50 px-2 py-0.5 font-mono text-xs text-muted-foreground sm:inline-block">
                {userSite}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => selectTab("profile")}
              className="flex items-center gap-2 rounded-full border bg-card py-1 pl-1 pr-2.5 text-xs font-medium transition-colors hover:bg-accent"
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

        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          <div className="mx-auto max-w-5xl">
            {tab === "analytics" && <AnalyticsTab report={snapshot?.analytics} access={access} isDemo={!snapshot?.analytics} />}
            {tab === "audit" && <AuditTab defaultUrl={userSite} initialMode={auditMode} />}
            {tab === "geo" && (
              <GeoTab
                site={userSite}
                onRunGeoAudit={() => {
                  setAuditMode("geo");
                  selectTab("audit");
                }}
              />
            )}
            {tab === "semantics" && <SemanticsTab />}
            {tab === "collections" && <CollectionsTab items={snapshot?.collections} isDemo={!snapshot?.collections?.length} />}
            {tab === "news" && <NewsTab items={snapshot?.news} isDemo={!snapshot?.news?.length} />}
            {tab === "blog" && <BlogTab items={snapshot?.blog} isDemo={!snapshot?.blog?.length} />}
            {tab === "profile" && (
              <ProfileTab
                user={user}
                onUpdate={(patch) => setUser((prev) => (prev ? { ...prev, ...patch } : prev))}
                onLogout={handleLogout}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
