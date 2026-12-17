"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ArrowUpToLine, Check, ExternalLink, Loader2, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { accPost, accUploadAvatar, avatarUrl, initials, type AccountProject, type AccountUser } from "@/lib/account";
import { ProjectFavicon } from "./project-favicon";
import { EmailCodeForm } from "./email-code-form";
import { TelegramLinkForm } from "./telegram-link-form";

function ProjectRow({
  project,
  index,
  total,
  orderedCategories,
  busy,
  onCategoryChange,
  onMove,
  onDelete,
}: {
  project: AccountProject;
  index: number;
  total: number;
  orderedCategories: [string, string][];
  busy: boolean;
  onCategoryChange: (id: number, category: string) => void;
  onMove: (index: number, targetIndex: number) => void;
  onDelete: (id: number) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
        setConfirmDelete(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setConfirmDelete(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-background px-3 py-2.5">
      <a
        href={project.url || `https://${project.host}/`}
        target="_blank"
        rel="noopener noreferrer"
        className="flex min-w-0 flex-1 items-center gap-2 text-sm font-medium hover:text-brand hover:underline"
      >
        <ProjectFavicon host={project.host} className="size-4" />
        <span className="truncate">{project.host}</span>
        <ExternalLink className="size-3 shrink-0 text-muted-foreground" />
      </a>

      <div className="flex shrink-0 items-center gap-2">
        <select
          aria-label={`Тип бизнеса для ${project.host}`}
          value={project.category ?? ""}
          disabled={busy}
          onChange={(e) => onCategoryChange(project.id, e.currentTarget.value)}
          className="h-8 max-w-44 rounded-md border bg-card px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="">Без категории</option>
          {orderedCategories.map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>

        <div ref={menuRef} className="relative">
          <button
            type="button"
            disabled={busy}
            aria-label={`Изменить очередь ${project.host}`}
            aria-expanded={menuOpen}
            title="Изменить очередь"
            onClick={() => {
              setMenuOpen((v) => !v);
              setConfirmDelete(false);
            }}
            className="inline-flex size-8 items-center justify-center rounded-md border bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-50"
          >
            <ArrowUpDown className="size-3.5" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-full z-40 mt-1.5 w-48 rounded-lg border bg-card p-1.5 text-xs shadow-lg">
              {total > 1 && (
                <div className="space-y-0.5">
                  <button
                    type="button"
                    disabled={index === 0 || busy}
                    onClick={() => {
                      onMove(index, 0);
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-40"
                  >
                    <ArrowUpToLine className="size-3.5 text-muted-foreground" />
                    Поставить первым
                  </button>
                  <button
                    type="button"
                    disabled={index === 0 || busy}
                    onClick={() => {
                      onMove(index, index - 1);
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-40"
                  >
                    <ArrowUp className="size-3.5 text-muted-foreground" />
                    Переместить выше
                  </button>
                  <button
                    type="button"
                    disabled={index === total - 1 || busy}
                    onClick={() => {
                      onMove(index, index + 1);
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-40"
                  >
                    <ArrowDown className="size-3.5 text-muted-foreground" />
                    Переместить ниже
                  </button>
                </div>
              )}

              <div className={total > 1 ? "mt-1 border-t pt-1" : ""}>
                {confirmDelete ? (
                  <div className="flex items-center justify-between gap-1.5 px-2 py-1">
                    <span className="font-medium text-red-600 dark:text-red-400">Удалить?</span>
                    <span className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          onDelete(project.id);
                          setMenuOpen(false);
                        }}
                        className="rounded bg-red-600 px-1.5 py-0.5 font-medium text-white hover:bg-red-700"
                      >
                        Да
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="rounded border px-1.5 py-0.5 hover:bg-accent"
                      >
                        Нет
                      </button>
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmDelete(true)}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-red-600 transition-colors hover:bg-red-500/10 dark:text-red-400"
                  >
                    <Trash2 className="size-3.5" />
                    Удалить проект
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function ProfileTab({
  user,
  projects,
  categories,
  onUpdate,
  onProjectsListChange,
  onProjectsChange,
}: {
  user: AccountUser;
  projects: AccountProject[];
  categories: Record<string, string>;
  onUpdate: (patch: Partial<AccountUser>) => void;
  onProjectsListChange: (list: AccountProject[]) => void;
  onProjectsChange: (list: AccountProject[], selectId?: number) => void;
}) {
  const [name, setName] = useState(user.name ?? user.tgName ?? "");
  const [email, setEmail] = useState(user.email ?? "");
  const [birthday, setBirthday] = useState(user.birthday ?? "");
  const [busy, setBusy] = useState(false);
  const [projBusy, setProjBusy] = useState(false);
  const [projError, setProjError] = useState("");
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [linkingEmail, setLinkingEmail] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const img = avatarUrl(user);

  const orderedCategories = useMemo(
    () =>
      Object.entries(categories).sort((a, b) => {
        if (a[0] === "other") return 1;
        if (b[0] === "other") return -1;
        return a[1].localeCompare(b[1], "ru");
      }),
    [categories],
  );

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      await accPost("profile", { name: name.trim(), email: email.trim(), birthday });
      onUpdate({ name: name.trim(), email: email.trim(), birthday });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarBusy(true);
    setError("");
    try {
      const res = await accUploadAvatar(file);
      onUpdate({ avatar: res.avatar });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setAvatarBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function removeAvatar() {
    setAvatarBusy(true);
    setError("");
    try {
      await accPost("avatar", { remove: true });
      onUpdate({ avatar: 0 });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setAvatarBusy(false);
    }
  }

  async function changeCategory(id: number, category: string) {
    setProjBusy(true);
    setProjError("");
    try {
      const res = await accPost<{ category: string | null }>("project_category", { id, category });
      onProjectsListChange(projects.map((p) => (p.id === id ? { ...p, category: res.category } : p)));
    } catch (err) {
      setProjError((err as Error).message);
    } finally {
      setProjBusy(false);
    }
  }

  async function moveProject(fromIndex: number, toIndex: number) {
    if (fromIndex === toIndex || toIndex < 0 || toIndex >= projects.length) return;
    const next = [...projects];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    onProjectsListChange(next);
    setProjBusy(true);
    setProjError("");
    try {
      const res = await accPost<{ ok: boolean; projects: AccountProject[] }>("project_reorder", {
        ids: next.map((p) => p.id),
      });
      onProjectsListChange(res.projects);
    } catch (err) {
      setProjError((err as Error).message);
      onProjectsListChange(projects);
    } finally {
      setProjBusy(false);
    }
  }

  async function deleteProject(id: number) {
    setProjBusy(true);
    setProjError("");
    try {
      const res = await accPost<{ ok: boolean; projects: AccountProject[] }>("project_delete", { id });
      onProjectsChange(res.projects, res.projects[0]?.id);
    } catch (err) {
      setProjError((err as Error).message);
    } finally {
      setProjBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="rounded-xl border bg-card p-5">
        <h2 className="text-sm font-semibold">Фотография профиля</h2>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          {img ? (
            <img src={img} alt="Аватар" className="size-16 rounded-full border object-cover" />
          ) : (
            <div className="flex size-16 items-center justify-center rounded-full border bg-muted text-lg font-semibold text-muted-foreground">
              {initials(user)}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onPickFile} />
            <Button type="button" variant="outline" size="sm" disabled={avatarBusy} onClick={() => fileRef.current?.click()}>
              {avatarBusy ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
              Загрузить фото
            </Button>
            {img && (
              <Button type="button" variant="ghost" size="sm" disabled={avatarBusy} onClick={removeAvatar}>
                <Trash2 className="size-3.5" />
                Удалить
              </Button>
            )}
          </div>
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">JPG, PNG или WebP до 5 МБ. Автоматически обрежется в квадрат.</p>
      </div>

      <form onSubmit={saveProfile} className="space-y-4 rounded-xl border bg-card p-5">
        <h2 className="text-sm font-semibold">Личные данные</h2>

        <div className="space-y-1.5">
          <label htmlFor="prof-name" className="text-xs font-medium">Имя</label>
          <input
            id="prof-name"
            type="text"
            placeholder="Как к вам обращаться"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="prof-email" className="text-xs font-medium">Почта для связи</label>
          <input
            id="prof-email"
            type="email"
            placeholder="name@company.ru"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="prof-bd" className="text-xs font-medium">Дата рождения</label>
          <input
            id="prof-bd"
            type="date"
            value={birthday}
            onChange={(e) => setBirthday(e.target.value)}
            className="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
          />
        </div>

        {error && (
          <p className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400" role="alert">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <Button type="submit" disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : saved ? <Check className="size-4" /> : null}
            {saved ? "Сохранено" : "Сохранить изменения"}
          </Button>
        </div>
      </form>

      <section className="space-y-3 rounded-xl border bg-card p-5" aria-labelledby="profile-sign-in">
        <h2 id="profile-sign-in" className="text-sm font-semibold">Способы входа</h2>
        <div className="space-y-2 border-t pt-3">
          <h3 className="text-sm font-medium">Почта</h3>
          {user.loginEmail ? (
            <p className="break-all text-sm" role="status">{user.loginEmail} <span className="text-muted-foreground">· Подтверждена</span></p>
          ) : linkingEmail ? (
            <EmailCodeForm
              mode="link"
              initialEmail={email}
              onCancel={() => setLinkingEmail(false)}
              onLinked={(loginEmail) => { onUpdate({ loginEmail }); setLinkingEmail(false); }}
            />
          ) : (
            <>
              <p className="text-sm text-muted-foreground">Подтвердите адрес, чтобы входить в этот кабинет по коду из письма.</p>
              <Button type="button" variant="outline" onClick={() => setLinkingEmail(true)}>Подтвердить адрес</Button>
            </>
          )}
        </div>
        <div className="space-y-2 border-t pt-3">
          <h3 className="text-sm font-medium">Telegram</h3>
          {user.hasTelegram ? (
            <p className="break-all text-sm" role="status">
              {user.tgUsername ? `@${user.tgUsername}` : user.tgName}
              {(user.tgUsername || user.tgName) && <span className="text-muted-foreground"> · </span>}
              <span className="text-muted-foreground">Подтверждён</span>
            </p>
          ) : <TelegramLinkForm onLinked={onUpdate} />}
        </div>
      </section>

      <section className="space-y-3 rounded-xl border bg-card p-5" aria-labelledby="profile-projects">
        <div>
          <h2 id="profile-projects" className="text-sm font-semibold">Проекты</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Выберите тип бизнеса для рекомендаций коллекций и настройте порядок проектов в меню.
          </p>
        </div>
        {projError && (
          <p className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400" role="alert">
            {projError}
          </p>
        )}
        {projects.length === 0 ? (
          <p className="text-xs text-muted-foreground">Проекты ещё не добавлены. Добавьте сайт через меню проектов слева.</p>
        ) : (
          <div className="space-y-2">
            {projects.map((p, index) => (
              <ProjectRow
                key={p.id}
                project={p}
                index={index}
                total={projects.length}
                orderedCategories={orderedCategories}
                busy={projBusy}
                onCategoryChange={(id, cat) => void changeCategory(id, cat)}
                onMove={(from, to) => void moveProject(from, to)}
                onDelete={(id) => void deleteProject(id)}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
