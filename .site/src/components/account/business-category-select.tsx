import type { ComponentProps } from "react";

type Props = ComponentProps<"select"> & { categories: Record<string, string> };

export function BusinessCategorySelect({ categories, ...props }: Props) {
  const ordered = Object.entries(categories).sort((a, b) => {
    if (a[0] === "other") return 1;
    if (b[0] === "other") return -1;
    return a[1].localeCompare(b[1], "ru");
  });

  return (
    <label className="grid gap-1.5 text-xs font-medium">
      Категория бизнеса
      <select {...props} className="h-9 w-full rounded-md border bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <option value="">Без категории</option>
        {ordered.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>
  );
}
