"use client";

import Link from "next/link";
import { Container } from "@/components/container";

export default function AccountError({ reset }: { error: Error; reset: () => void }) {
  return (
    <Container className="py-16 text-center">
      <div className="mx-auto max-w-md space-y-4">
        <h1 className="text-xl font-semibold">Не удалось загрузить личный кабинет</h1>
        <p className="text-sm text-muted-foreground">
          Попробуйте обновить страницу. Если ошибка повторится, откройте кабинет заново.
        </p>
        <div className="flex justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            Попробовать снова
          </button>
          <Link
            href="/"
            className="inline-flex h-10 items-center justify-center rounded-md border bg-background px-4 text-sm font-medium hover:bg-accent"
          >
            На главную
          </Link>
        </div>
      </div>
    </Container>
  );
}
