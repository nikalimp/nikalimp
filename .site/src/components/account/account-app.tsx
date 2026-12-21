"use client";

import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  Compass,
  ListChecks,
  ArrowRight,
  BarChart3,
  Calendar,
  FileBarChart2,
  FolderKanban,
  HelpCircle,
  Inbox,
  KeyRound,
  Loader2,
  LogOut,
  Menu,
  Mic,
  Network,
  Newspaper,
  SearchCheck,
  Target,
  Lock,
  LockOpen,
  X,
  KanbanSquare,
  Settings2,
  ShieldCheck,
  Users,
  Wallet,
  Zap,
} from "lucide-react";
import dynamic from "next/dynamic";
import { Dialog } from "radix-ui";
import { BriefWizard } from "@/components/brief-wizard";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { toast, Toaster } from "@/components/ui/toast";
import { NotificationsBell } from "./notifications-bell";
import { LoginView, type LinkLogin } from "./login-view";
import { OnboardingView } from "./onboarding-view";
import { AnalyticsTab } from "./analytics-tab";
import { AuditTab } from "./audit-tab";
import { BlogTab, NewsTab } from "./content-tabs";
import { AccountCart } from "./account-cart";
import { CollectionCards } from "./collection-cards";
import { CompetitorsTab } from "./competitors-tab";
import { ProfileTab } from "./profile-tab";
import { ProjectSwitcher } from "./project-switcher";
import { ReportsTab } from "./reports-tab";
import { SemanticsTab } from "./semantics-tab";
import { SitemapTab } from "./sitemap-tab";
import { ClientLocked } from "./zones";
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
  type BlogItem,
  type OnboardingData,
} from "@/lib/account";
import { takeLoginSite } from "@/lib/audit-run";
import { cn } from "@/lib/utils";

// Студия грузится только у сотрудников: клиенты не скачивают её код.
const StudioApp = dynamic(() => import("@/components/studio/studio-app").then((m) => m.StudioApp), { ssr: false });

type NavItem = { id: AccountTab; label: string; icon: React.ComponentType<{ className?: string }> };

// Зоны доступа — specs/account.md, «Зоны доступа»: общие разделы, «Клиентам» (синий акцент), «Администраторам» (инверсия).
const BASE_NAV: NavItem[] = [
  { id: "analytics", label: "Аналитика", icon: BarChart3 },
  { id: "reports", label: "Отчёты", icon: FileBarChart2 },
  { id: "audit", label: "SEO-аудит", icon: SearchCheck },
  { id: "semantics", label: "Поисковые запросы", icon: KeyRound },
  { id: "competitors", label: "Конкуренты", icon: Target },
  { id: "sitemap", label: "Карта сайта", icon: Network },
];

const CLIENT_NAV: NavItem[] = [
  { id: "collections", label: "Коллекции", icon: FolderKanban },
  { id: "news", label: "Новости", icon: Newspaper },
  { id: "blog", label: "Контент-завод", icon: Calendar },
];

const NAV: NavItem[] = [...BASE_NAV, ...CLIENT_NAV];
const CLIENT_TABS = new Set<AccountTab>(CLIENT_NAV.map((n) => n.id));

// Студия разнесена по смыслу на разделы. Адреса — #studio/… (specs/studio.md §8).
type StudioSection = "strategy" | "finance" | "deals" | "leads" | "signals" | "clients" | "tasks" | "calendar" | "calls" | "settings";
const STUDIO_NAV: { id: StudioSection; label: string; hash: string; icon: React.ComponentType<{ className?: string }>; help: string }[] = [
  { id: "strategy", label: "Стратегия", hash: "#studio/strategy", icon: Compass, help: "Позиционирование, манифест и план развития студии." },
  { id: "finance", label: "Бухгалтерия", hash: "#studio/finance", icon: Wallet, help: "Оплаты клиентов, расходы, подписки и прибыль студии." },
  { id: "calendar", label: "Календарь", hash: "#studio/calendar", icon: Calendar, help: "Занятость команды и повестка планёрок." },
  { id: "calls", label: "Записи звонков", hash: "#studio/calls", icon: Mic, help: "Записи планёрок и клиентских звонков: саммари, транскрипты и задачи команды." },
  { id: "tasks", label: "Задачи", hash: "#studio/tasks", icon: ListChecks, help: "Ответственные, сроки и еженедельные отчёты клиентам." },
  { id: "leads", label: "Заявки", hash: "#studio/leads", icon: Inbox, help: "Входящие заявки с сайта и кабинета, записи на консультацию и перевод в сделку." },
  { id: "signals", label: "Сигналы", hash: "#studio/signals", icon: Zap, help: "Запросы из Telegram-чатов и веб-источников: разбор свайпами и перевод в сделку." },
  { id: "deals", label: "Сделки", hash: "#studio", icon: KanbanSquare, help: "Доска сделок по этапам: поиск, карточка сделки, перенос между этапами и итог." },
  { id: "clients", label: "Клиенты", hash: "#studio/clients", icon: Users, help: "Клиенты студии: поиск, карточка клиента, его сделки и история изменений." },
  { id: "settings", label: "Настройки", hash: "#studio/stages", icon: Settings2, help: "Этапы сделок и статусы задач. Администратору — ещё корзина удалённых записей и журнал изменений." },
];

function readStudioSection(): StudioSection {
  if (typeof window === "undefined") return "deals";
  const view = window.location.hash.replace(/^#/, "").split(/[/?]/)[1] ?? "";
  if (view === "strategy") return "strategy";
  if (view === "finance") return "finance";
  if (view === "calendar") return "calendar";
  if (view === "calls") return "calls";
  if (view === "tasks") return "tasks";
  if (view === "leads") return "leads";
  if (view === "signals") return "signals";
  if (view === "clients" || view === "client") return "clients";
  if (view === "stages" || view === "task-statuses" || view === "trash" || view === "journal") return "settings";
  return "deals";
}

const NAV_ITEM = "group relative flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors";

/** Иконка справа от пункта меню с подсказкой при наведении и фокусе. */
function NavHint({ icon: Icon, hint, className }: { icon: React.ComponentType<{ className?: string }>; hint: string; className?: string }) {
  return (
    <>
      <Icon aria-hidden="true" className={cn("ml-auto size-3.5 shrink-0", className)} />
      <span
        role="tooltip"
        className="pointer-events-none absolute right-0 top-full z-20 mt-1 w-52 rounded-md border bg-card px-2.5 py-1.5 text-left text-xs font-normal leading-snug text-muted-foreground opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
      >
        {hint}
      </span>
    </>
  );
}
const SIDEBAR_ACTION = "inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-md px-2 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-60";

const TAB_HELP: Record<AccountTab, string> = {
  analytics: "Клики, показы, CTR, средняя позиция и топ запросов из Яндекс Вебмастера, Google Search Console и Bing Webmaster за 28 дней.",
  reports: "Недельные и живые отчёты по здоровью сайта, ИИ-ботам, поисковому трафику, заявкам и публикациям. Можно сформировать свежий отчёт или скачать PDF.",
  audit: "Бесплатные проверки сайта для поиска и нейросетей. Здесь же можно заказать замер упоминаний бизнеса в ответах нейросетей.",
  semantics: "Облако целевых запросов проекта и фактический спрос из Яндекса и Google. Запросы используются для SEO, контент-завода и GEO-замеров.",
  competitors: "Список прямых и поисковых конкурентов проекта. Используется для ежемесячного мониторинга, GEO-аудита и страниц сравнения.",
  sitemap: "Все страницы сайта списком и\u00A0на\u00A0графе со\u00A0статусами index, noindex, draft и\u00A0archive. Внешняя окружность на\u00A0графе показывает показы, внутренний круг\u00A0— клики.",
  collections: "Программные подборки и справочники страниц под вашу нишу — привлекают целевой поисковый трафик и цитируются нейросетями.",
  news: "Автоматический ежедневный парсинг новостей с переписыванием в стиле бренда (TOV) и форма отправки своих инфоповодов на публикацию.",
  blog: "Календарь контент-плана: показывает запланированные и вышедшие статьи, позволяет отправить правку с комментарием и отслеживать показы, клики и заявки.",
  profile: "Личные данные, фотография профиля и настройки проектов: тип бизнеса и порядок отображения в меню.",
  studio: "Рабочее место команды. Видно только сотрудникам студии.",
};

function HeaderHelpTooltip({ title, text }: { title: string; text: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpen(false);
  }, [title]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div
      ref={ref}
      className="relative inline-flex items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label={`Что такое «${title}»`}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex size-6 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <HelpCircle className="size-3.5" />
      </button>
      {open && (
        <div
          role="tooltip"
          className="absolute left-0 top-full z-50 mt-2 w-[min(20rem,calc(100vw-3rem))] rounded-xl border bg-card p-3 text-xs leading-relaxed text-muted-foreground shadow-xl"
        >
          <p className="mb-1 font-semibold text-foreground">{title}</p>
          <p>{text}</p>
        </div>
      )}
    </div>
  );
}

const VALID_TABS = new Set<string>([...NAV.map((n) => n.id), "profile", "studio"]);

function readHashTab(): AccountTab {
  if (typeof window === "undefined") return "analytics";
  const h = window.location.hash.replace(/^#/, "");
  if (h === "geo") return "audit";
  if (h === "studio" || h.startsWith("studio/") || h.startsWith("studio?")) return "studio";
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

function hasPendingSite(requested: string) {
  if (requested.trim()) return true;
  try {
    return Boolean(sessionStorage.getItem("nk_pending_site")?.trim());
  } catch {
    return false;
  }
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

export function AccountApp({ categories, contentPlan = [] }: { categories: Record<string, string>; contentPlan?: BlogItem[] }) {
  return (
    <AccountErrorBoundary>
      <AccountAppInner categories={categories} contentPlan={contentPlan} />
      <Toaster />
    </AccountErrorBoundary>
  );
}

function AccountAppInner({ categories, contentPlan }: { categories: Record<string, string>; contentPlan: BlogItem[] }) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<AccountUser | null>(null);
  const [access, setAccess] = useState<AccessInfo>({});
  const [projects, setProjects] = useState<AccountProject[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<number | null>(null);
  const [snapshot, setSnapshot] = useState<AccountSnapshot | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [hasPassport, setHasPassport] = useState(false);
  const [isMasterAdmin, setIsMasterAdmin] = useState(false);
  const [studioAdmin, setStudioAdmin] = useState(false);
  const [isStudio, setIsStudio] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [tab, setTab] = useState<AccountTab>("analytics");
  const [studioSection, setStudioSection] = useState<StudioSection>("deals");
  const [mobileNav, setMobileNav] = useState(false);
  const [briefOpen, setBriefOpen] = useState(false);
  const [requestedSite, setRequestedSite] = useState("");
  const [linkLogin, setLinkLogin] = useState<LinkLogin | null>(null);
  // Сайт, который пришёл с главной: его аудит запускается сам один раз
  const [autoHost, setAutoHost] = useState("");
  const [skipping, setSkipping] = useState(false);
  const [skipFailed, setSkipFailed] = useState(false);
  // Проекты пользователя загружены: только после этого решаем, добавлять ли сайт из ссылки.
  const [projectsReady, setProjectsReady] = useState(false);
  const [autoAdding, setAutoAdding] = useState(false);
  const [autoAddError, setAutoAddError] = useState("");
  const autoAddTried = useRef(false);

  const dataRequest = useRef(0);
  const mobileMenuTrigger = useRef<HTMLButtonElement>(null);
  const briefReturnFocus = useRef<HTMLButtonElement | null>(null);

  async function loadProjectData(projectId: number | null) {
    const requestId = ++dataRequest.current;
    setDataLoading(Boolean(projectId));
    setSnapshot(null);
    setHasPassport(false);
    if (!projectId) return;
    try {
      const res = await accGet<{ snapshot: AccountSnapshotResponse | null; hasPassport?: boolean }>(
        "data",
        { project_id: projectId },
      );
      if (dataRequest.current !== requestId) return;
      setSnapshot(normalizeAccountSnapshot(res.snapshot));
      setHasPassport(res.hasPassport === true);
    } catch {
      if (dataRequest.current !== requestId) return;
      setSnapshot(null);
    } finally {
      if (dataRequest.current === requestId) setDataLoading(false);
    }
  }

  useEffect(() => {
    if (!mobileNav) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileNav(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mobileNav]);

  // Показываем результат входа по ссылке из бота после загрузки кабинета.
  const bootToast = useRef<Parameters<typeof toast>[0] | null>(null);
  useEffect(() => {
    if (loading || !bootToast.current) return;
    toast(bootToast.current);
    bootToast.current = null;
  }, [loading]);

  useEffect(() => {
    // Вход по кнопке из бота: #login=<токен>-<код>. Данные сразу убираем из адресной строки.
    const loginHash = window.location.hash.match(/^#login=([a-f0-9]{24})-(\d{6})$/);
    if (loginHash) {
      setLinkLogin({ token: loginHash[1], code: loginHash[2] });
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    const site = new URLSearchParams(window.location.search).get("site")?.trim() || (loginHash ? takeLoginSite() : "");
    setRequestedSite(site);
    setAutoHost(siteHost(site));
    setTab(window.location.hash ? readHashTab() : site ? "audit" : "analytics");
    setStudioSection(readStudioSection());
    if (readTgInitData()) notifyTgReady();
    const onHash = () => {
      setTab(readHashTab());
      setStudioSection(readStudioSection());
    };
    window.addEventListener("hashchange", onHash);

    // Вход по одноразовой ссылке из бота после брифа: ?magic=<token>. Токен сразу убираем из адресной строки.
    const magic = new URLSearchParams(window.location.search).get("magic") ?? "";
    if (magic) {
      const url = new URL(window.location.href);
      url.searchParams.delete("magic");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
    const boot: Promise<unknown> = magic
      ? accPost("magic_login", { token: magic })
          .then(() => { bootToast.current = { title: "Кабинет активирован", description: "План и смету пришлю сюда и в Telegram." }; })
          .catch((err: Error) => { bootToast.current = { title: "Ссылка не сработала", description: err.message, tone: "error" }; })
      : Promise.resolve();

    boot
      .then(() => accGet<{ user: AccountUser | null; access?: AccessInfo; projects?: AccountProject[]; isMasterAdmin?: boolean; studio?: boolean; studioAdmin?: boolean }>("me"))
      .then(async (res) => {
        if (res.access) setAccess(res.access);
        setIsMasterAdmin(res.isMasterAdmin === true);
        setStudioAdmin(res.studioAdmin === true);
        setIsStudio(res.studio === true);
        if (res.user) {
          setUser(res.user);
          const list = res.projects ?? [];
          setProjects(list);
          setProjectsReady(true);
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
            setProjectsReady(true);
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

  // Новый пользователь пришёл с адресом сайта: онбординг не нужен — сразу проект и аудит.
  useEffect(() => {
    if (!user || user.onboardedAt || skipping || skipFailed) return;
    let site = requestedSite;
    if (!site) {
      try {
        site = sessionStorage.getItem("nk_pending_site") ?? "";
      } catch {}
    }
    if (!site.trim()) return;
    setSkipping(true);
    accPost<{ ok: boolean; projects?: AccountProject[] }>("onboarding", { goal: "audit", site: site.trim(), target: "" })
      .then((res) => {
        try {
          sessionStorage.removeItem("nk_pending_site");
        } catch {}
        const list = res.projects ?? [];
        const host = siteHost(site);
        setAutoHost(host);
        setRequestedSite("");
        setUser((prev) => (prev ? { ...prev, onboarding: { goal: "audit", site: site.trim(), target: "" } as OnboardingData, onboardedAt: new Date().toISOString() } : prev));
        setProjects(list);
        setProjectsReady(true);
        const id = list.find((p) => p.host === host)?.id ?? list[0]?.id ?? null;
        setActiveProjectId(id);
        loadProjectData(id);
        selectTab("audit");
      })
      .catch(() => {
        // Не вышло — покажем обычный онбординг с заполненным адресом
        setSkipFailed(true);
      })
      .finally(() => setSkipping(false));
  }, [user, requestedSite]); // eslint-disable-line react-hooks/exhaustive-deps

  // Вошедший пользователь пришёл с адресом сайта, которого нет в его проектах: добавляем сайт сам.
  // Превью аудита человек уже видел при входе, переспрашивать «Проверим сайт?» не нужно.
  useEffect(() => {
    if (!user?.onboardedAt || !projectsReady || autoAddTried.current) return;
    const site = requestedSite.trim();
    const host = siteHost(site);
    if (!host || projects.some((p) => p.host === host)) return;
    autoAddTried.current = true;
    try {
      sessionStorage.removeItem("nk_pending_site");
    } catch {}
    setAutoAdding(true);
    accPost<{ id: number; projects: AccountProject[] }>("project_add", { url: site })
      .then((res) => {
        setAutoHost(host);
        handleProjectsChange(res.projects, res.id);
        selectTab("audit");
      })
      .catch((err: Error) => setAutoAddError(err.message))
      .finally(() => setAutoAdding(false));
  }, [user, projectsReady, requestedSite, projects]); // eslint-disable-line react-hooks/exhaustive-deps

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

  function openBrief(trigger: HTMLButtonElement | null) {
    briefReturnFocus.current = mobileNav ? mobileMenuTrigger.current : trigger;
    setMobileNav(false);
    setBriefOpen(true);
  }

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await accPost("logout");
      window.location.replace("/");
    } catch {
      setLoggingOut(false);
      toast({ title: "Не удалось выйти", description: "Попробуйте ещё раз.", tone: "error" });
    }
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
        requestedSite={requestedSite}
        linkLogin={linkLogin}
        onLogin={(u) => {
          setUser(u);
          accGet<{ access?: AccessInfo; projects?: AccountProject[]; isMasterAdmin?: boolean; studio?: boolean; studioAdmin?: boolean }>("me")
            .then((r) => {
              if (r.access) setAccess(r.access);
              setIsMasterAdmin(r.isMasterAdmin === true);
              setStudioAdmin(r.studioAdmin === true);
              setIsStudio(r.studio === true);
              const list = Array.isArray(r.projects) ? r.projects : [];
              setProjects(list);
              setProjectsReady(true);
              const firstId = initialProjectId(list, requestedSite);
              setActiveProjectId(firstId);
              loadProjectData(firstId);
            })
            .catch(() => loadProjectData(null));
        }}
      />
    );
  }

  if (!user.onboardedAt && !skipFailed && (skipping || hasPendingSite(requestedSite))) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-sm text-muted-foreground" role="status">
        <Loader2 className="size-6 animate-spin text-brand" />
        Готовим проверку сайта…
      </div>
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
            setProjectsReady(true);
            // Цель «аудит»: открываем введённый сайт и проверяем его сразу, без лишнего нажатия.
            const host = data.goal === "audit" ? siteHost(data.site ?? "") : "";
            if (host) setAutoHost(host);
            const firstId = (host ? updatedProjects.find((p) => p.host === host)?.id : undefined) ?? updatedProjects[0]?.id ?? null;
            setActiveProjectId(firstId);
            loadProjectData(firstId);
          }
          selectTab(data.goal === "audit" ? "audit" : "analytics");
        }}
      />
    );
  }

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? null;
  const siteToAdd = autoAdding || siteHost(requestedSite) === activeProject?.host ? "" : requestedSite;
  const visibleTab = tab === "studio" && !isStudio ? "analytics" : tab;
  // Гость видит клиентский раздел под плашкой «Доступно для клиентов». Пока данные грузятся, плашку не показываем.
  const clientLocked = CLIENT_TABS.has(visibleTab) && !hasPassport && !dataLoading;
  const studioItem = STUDIO_NAV.find((s) => s.id === studioSection) ?? STUDIO_NAV[0];
  const pageTitle =
    visibleTab === "profile" ? "Профиль" : visibleTab === "studio" ? `Студия · ${studioItem.label}` : (NAV.find((n) => n.id === visibleTab)?.label ?? "Аналитика");
  const pageHelp = visibleTab === "studio" ? `${studioItem.help} ${TAB_HELP.studio}` : TAB_HELP[visibleTab];
  const img = avatarUrl(user);

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center gap-2 border-b px-3">
        <ProjectSwitcher
          projects={projects}
          activeId={activeProject?.id ?? null}
          limit={user.projectLimit ?? 2}
          suggestedUrl={siteToAdd}
          onSelect={handleSelectProject}
          onProjectsChange={handleProjectsChange}
          onOpenSettings={() => selectTab("profile")}
          onOpenBrief={openBrief}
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
        {BASE_NAV.map((item) => {
          const selected = visibleTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={selected ? "page" : undefined}
              onClick={() => selectTab(item.id)}
              className={cn(NAV_ITEM, selected ? "bg-accent font-medium text-foreground" : "text-muted-foreground hover:bg-accent/60 hover:text-foreground")}
            >
              <item.icon className={cn("size-4 shrink-0", selected ? "text-brand" : "text-muted-foreground")} />
              {item.label}
            </button>
          );
        })}

        <div className="mt-4 space-y-1 border-t pt-4">
          <div className="space-y-1">
            {CLIENT_NAV.map((item) => {
              const selected = visibleTab === item.id;
              const open = hasPassport;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={selected ? "page" : undefined}
                  aria-label={`${item.label} · ${open ? "открыто для вашего проекта" : "доступно клиентам"}`}
                  onClick={() => selectTab(item.id)}
                  className={cn(
                    NAV_ITEM,
                    selected ? "bg-brand font-medium text-white dark:text-black" : "bg-brand-bg text-brand hover:bg-brand/15",
                  )}
                >
                  <item.icon className="size-4 shrink-0" />
                  {item.label}
                  <NavHint
                    icon={open ? LockOpen : Lock}
                    className="text-current"
                    hint={
                      open
                        ? "Открыто: проект на сопровождении студии. Раздел доступен только клиентам."
                        : "Доступно клиентам на сопровождении. Нажмите, чтобы узнать, что внутри."
                    }
                  />
                </button>
              );
            })}
          </div>
        </div>

        {isStudio && (
          <div className="mt-4 space-y-1 border-t pt-4">
            <div className="space-y-1">
              {STUDIO_NAV.map((item) => {
                if ((item.id === "strategy" || item.id === "finance") && !studioAdmin) return null;
                const selected = visibleTab === "studio" && studioSection === item.id;
                return (
                  <a
                    key={item.id}
                    href={item.hash}
                    aria-current={selected ? "page" : undefined}
                    onClick={() => setMobileNav(false)}
                    className={cn(NAV_ITEM, "zone-admin hover:opacity-85", selected && "font-semibold ring-2 ring-brand ring-inset")}
                  >
                    <item.icon className={cn("size-4 shrink-0", selected ? "text-brand" : "text-muted-foreground")} />
                    {item.label}
                    <NavHint icon={ShieldCheck} hint="Раздел для администраторов студии. Клиенты и гости его не видят." />
                  </a>
                );
              })}
            </div>
          </div>
        )}
      </nav>

      <div className="flex items-center gap-1 border-t p-3">
        <ThemeToggle className={SIDEBAR_ACTION} showLabel />
        <button type="button" onClick={handleLogout} disabled={loggingOut} className={SIDEBAR_ACTION}>
          {loggingOut ? <Loader2 className="size-3.5 animate-spin" /> : <LogOut className="size-3.5" />}
          Выйти
        </button>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex bg-background text-foreground print:static print:block print:bg-white print:text-black">
      <AccountCart key={user.id} projectId={activeProject?.id ?? 0}>
      <aside className="hidden w-64 shrink-0 border-r bg-card md:block print:hidden">{sidebarContent}</aside>

      {mobileNav && (
        <div className="fixed inset-0 z-50 flex md:hidden print:hidden" role="dialog" aria-modal="true" aria-label="Меню кабинета">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileNav(false)} />
          <aside className="relative z-10 w-64 max-w-[82vw] border-r bg-card shadow-xl">{sidebarContent}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col print:block">
        <header className="relative z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b bg-background/90 px-4 backdrop-blur md:px-6 print:hidden">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              ref={mobileMenuTrigger}
              type="button"
              onClick={() => setMobileNav(true)}
              className="inline-flex size-8 items-center justify-center rounded-md hover:bg-accent md:hidden"
              aria-label="Открыть меню"
            >
              <Menu className="size-4" />
            </button>
            <h1 className="truncate text-base font-semibold">{pageTitle}</h1>
            <HeaderHelpTooltip title={pageTitle} text={pageHelp} />
          </div>

          <div className="flex items-center gap-2">
            <NotificationsBell key={user.id} />
            <button
              type="button"
              onClick={() => selectTab("profile")}
              aria-label="Профиль"
              className={cn(
                "flex items-center gap-2 rounded-full border p-1 text-xs font-medium transition-colors hover:bg-accent sm:pr-2.5",
                visibleTab === "profile" ? "border-brand bg-brand-bg/50" : "bg-card",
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

        <div className="flex-1 overflow-y-auto p-4 pb-12 md:p-6 md:pb-12 print:overflow-visible print:p-0">
          <div className={cn("mx-auto print:max-w-none", visibleTab === "studio" ? "max-w-[1600px]" : "max-w-5xl")}>
            {visibleTab === "analytics" && (
              <>
                <AnalyticsTab
                  key={activeProject?.id ?? 0}
                  report={snapshot?.analytics}
                  loading={dataLoading}
                  access={access}
                  site={activeProject?.host}
                  projectId={activeProject?.id ?? 0}
                />
                <section className="mt-8 flex flex-col items-start gap-4 rounded-xl border bg-card p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                  <div>
                    <h2 className="text-lg font-semibold">План и смета для нового сайта</h2>
                    <p className="mt-1 max-w-lg text-sm text-muted-foreground">
                      Расскажите о задаче в коротком брифе. Я предложу структуру сайта и пришлю смету.
                    </p>
                  </div>
                  <Button type="button" aria-haspopup="dialog" onClick={(event) => openBrief(event.currentTarget)}>
                    Получить план и смету <ArrowRight aria-hidden="true" />
                  </Button>
                </section>
              </>
            )}
            {visibleTab === "reports" && (
              <ReportsTab
                key={activeProject?.id ?? 0}
                project={activeProject}
                isMasterAdmin={isMasterAdmin}
              />
            )}
            {visibleTab === "audit" && (
              <AuditTab
                key={activeProject?.id ?? 0}
                project={activeProject}
                requestedSite={siteToAdd}
                addError={autoAddError}
                onProjectAdded={handleProjectsChange}
                autoRun={Boolean(autoHost) && activeProject?.host === autoHost}
                onAutoRan={() => setAutoHost("")}
              />
            )}
            {visibleTab === "semantics" && (
              <SemanticsTab
                key={activeProject?.id ?? 0}
                project={activeProject}
                report={snapshot?.analytics}
                blog={snapshot?.blog}
                passportQueries={snapshot?.queries}
              />
            )}
            {visibleTab === "competitors" && (
              <CompetitorsTab
                key={activeProject?.id ?? 0}
                project={activeProject}
                passportCompetitors={snapshot?.competitors}
              />
            )}
            {visibleTab === "sitemap" && (
              <SitemapTab
                key={activeProject?.id ?? 0}
                project={activeProject}
                sitemap={snapshot?.sitemap}
                collections={snapshot?.collections}
                blog={snapshot?.blog}
                news={snapshot?.news}
              />
            )}
            {clientLocked && <ClientLocked title={pageTitle} text={TAB_HELP[visibleTab]} onRequest={openBrief} />}
            {CLIENT_TABS.has(visibleTab) && dataLoading && (
              <div className="flex min-h-[260px] items-center justify-center">
                <Loader2 className="size-6 animate-spin text-muted-foreground" />
              </div>
            )}
            {CLIENT_TABS.has(visibleTab) && hasPassport && !dataLoading && (
              <>
                {visibleTab === "collections" && (
                  <CollectionCards
                    key={activeProject?.id ?? 0}
                    project={activeProject}
                    syncedCollections={snapshot?.collections}
                    report={snapshot?.analytics}
                  />
                )}
                {visibleTab === "news" && <NewsTab key={activeProject?.id ?? 0} items={snapshot?.news} projectId={activeProject?.id ?? 0} />}
                {visibleTab === "blog" && (
                  <BlogTab
                    key={activeProject?.id ?? 0}
                    items={snapshot?.blog}
                    fallbackPlan={contentPlan}
                    site={activeProject?.host}
                    channels={snapshot?.channels}
                    projectId={activeProject?.id ?? 0}
                  />
                )}
              </>
            )}
            {visibleTab === "studio" && (
              <StudioApp />
            )}
            {visibleTab === "profile" && (
              <ProfileTab
                user={user}
                projects={projects}
                categories={categories}
                onUpdate={(patch) => setUser((prev) => (prev ? { ...prev, ...patch } : prev))}
                onProjectsListChange={setProjects}
                onProjectsChange={handleProjectsChange}
              />
            )}
          </div>
        </div>
      </div>
      </AccountCart>
      <Dialog.Root open={briefOpen} onOpenChange={setBriefOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/50" />
          <Dialog.Content
            className="fixed left-1/2 top-1/2 z-[61] max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border bg-card p-4 text-foreground shadow-xl sm:p-6"
            aria-describedby={undefined}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              briefReturnFocus.current?.focus();
            }}
          >
            <div className="mb-4 flex items-center justify-between gap-4">
              <Dialog.Title className="text-lg font-semibold">Заказать разработку сайта</Dialog.Title>
              <Dialog.Close asChild>
                <Button type="button" variant="ghost" size="icon" aria-label="Закрыть бриф">
                  <X aria-hidden="true" />
                </Button>
              </Dialog.Close>
            </div>
            <BriefWizard
              user={user}
              onDone={() => {
                setBriefOpen(false);
                toast({ title: "Бриф отправлен", description: user.hasTelegram ? "План и смету пришлю в Telegram." : "План и смету пришлю на почту." });
              }}
              className="border-0 p-0 shadow-none sm:p-0"
            />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
