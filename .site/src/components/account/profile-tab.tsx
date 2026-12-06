"use client";

import { useRef, useState } from "react";
import { Check, Loader2, LogOut, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { accPost, accUploadAvatar, avatarUrl, initials, type AccountProject, type AccountUser } from "@/lib/account";
import { BusinessCategorySelect } from "./business-category-select";
import { ProjectFavicon } from "./project-favicon";

function ProjectSettingsCard({
  project,
  categories,
  isActive,
  onSelect,
  onProjectsChange,
}: {
  project: AccountProject;
  categories: Record<string, string>;
  isActive: boolean;
  onSelect: (id: number) => void;
  onProjectsChange: (list: AccountProject[], selectId?: number) => void;
}) {
  const [name, setName] = useState(project.name ?? "");
  const [description, setDescription] = useState(project.description ?? "");
  const [category, setCategory] = useState(project.category ?? "");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const res = await accPost<{ ok: boolean; projects: AccountProject[] }>("project_update", {
        id: project.id,
        name: name.trim(),
        description: description.trim(),
        category,
      });
      onProjectsChange(res.projects, isActive ? project.id : undefined);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setError("");
    try {
      const res = await accPost<{ ok: boolean; projects: AccountProject[] }>("project_delete", { id: project.id });
      onProjectsChange(res.projects, res.projects[0]?.id);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-3 rounded-lg border bg-background p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <ProjectFavicon host={project.host} className="size-4" />
          <span className="truncate text-sm font-medium">{project.host}</span>
          {isActive && (
            <span className="rounded-full bg-brand-bg px-2 py-0.5 text-[11px] font-medium text-brand">Активный</span>
          )}
        </div>
        {!isActive && (
          <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={() => onSelect(project.id)}>
            Выбрать проект
          </Button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor={`proj-name-${project.id}`} className="text-xs font-medium">Название проекта</label>
          <input
            id={`proj-name-${project.id}`}
            type="text"
            maxLength={100}
            placeholder={project.host}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-9 w-full rounded-md border bg-card px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
          />
        </div>
        <BusinessCategorySelect
          categories={categories}
          value={category}
          disabled={busy}
          onChange={(e) => setCategory(e.currentTarget.value)}
        />
      </div>

      <div className="space-y-1">
        <label htmlFor={`proj-desc-${project.id}`} className="text-xs font-medium">Краткое описание</label>
        <textarea
          id={`proj-desc-${project.id}`}
          rows={2}
          maxLength={400}
          placeholder="Чем занимается компания — используется в генераторе JSON-LD и аудитах"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full rounded-md border bg-card px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
        />
      </div>

      {error && (
        <p className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <Button type="submit" size="sm" disabled={busy}>
          {busy ? <Loader2 className="size-3.5 animate-spin" /> : saved ? <Check className="size-3.5" /> : null}
          {saved ? "Сохранено" : "Сохранить проект"}
        </Button>

        {confirmDelete ? (
          <div className="flex items-center gap-2 text-xs">
            <span className="text-red-600 dark:text-red-400">Удалить проект?</span>
            <Button type="button" size="sm" className="h-7 bg-red-600 px-2.5 text-xs text-white hover:bg-red-700" disabled={busy} onClick={() => void remove()}>
              Да, удалить
            </Button>
            <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-xs" disabled={busy} onClick={() => setConfirmDelete(false)}>
              Отмена
            </Button>
          </div>
        ) : (
          <Button type="button" variant="ghost" size="sm" className="text-muted-foreground hover:text-red-600" disabled={busy} onClick={() => setConfirmDelete(true)}>
            <Trash2 className="size-3.5" />
            Удалить
          </Button>
        )}
      </div>
    </form>
  );
}

export function ProfileTab({
  user,
  projects,
  activeProjectId,
  categories,
  onUpdate,
  onSelectProject,
  onProjectsChange,
  onLogout,
}: {
  user: AccountUser;
  projects: AccountProject[];
  activeProjectId: number | null;
  categories: Record<string, string>;
  onUpdate: (patch: Partial<AccountUser>) => void;
  onSelectProject: (id: number) => void;
  onProjectsChange: (list: AccountProject[], selectId?: number) => void;
  onLogout: () => void;
}) {
  const [name, setName] = useState(user.name ?? user.tgName ?? "");
  const [email, setEmail] = useState(user.email ?? "");
  const [birthday, setBirthday] = useState(user.birthday ?? "");
  const [busy, setBusy] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const img = avatarUrl(user);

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
          <label className="text-xs font-medium text-muted-foreground">Telegram</label>
          <input
            type="text"
            readOnly
            value={user.tgUsername ? `@${user.tgUsername}` : user.tgName || "Привязан"}
            className="h-10 w-full rounded-md border bg-muted/50 px-3 text-sm text-muted-foreground outline-none"
          />
        </div>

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
          <label htmlFor="prof-email" className="text-xs font-medium">Электронная почта</label>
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
          <Button type="button" variant="outline" onClick={onLogout}>
            <LogOut className="size-4" />
            Выйти из кабинета
          </Button>
        </div>
      </form>

      <section className="space-y-4 rounded-xl border bg-card p-5" aria-labelledby="profile-projects">
        <div>
          <h2 id="profile-projects" className="text-sm font-semibold">Проекты и настройки</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Настройте название, описание и категорию бизнеса для каждого сайта — они влияют на рекомендации коллекций и разметку JSON-LD.
          </p>
        </div>
        {projects.length === 0 ? (
          <p className="text-xs text-muted-foreground">Проекты ещё не добавлены. Добавьте сайт через меню проектов слева.</p>
        ) : (
          <div className="space-y-3">
            {projects.map((p) => (
              <ProjectSettingsCard
                key={p.id}
                project={p}
                categories={categories}
                isActive={p.id === activeProjectId}
                onSelect={onSelectProject}
                onProjectsChange={onProjectsChange}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
