"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useQuest } from "@/lib/use-quest";

// Загрузчик квеста для layout: трекер, диалог и форма приходят отдельным чанком и только участникам охоты.
const Tracker = dynamic(() => import("./hacker-tracker"), { ssr: false });

export function HackerQuest() {
  const quest = useQuest();
  const [kept, setKept] = useState(false);
  // После отправки формы трекер остаётся до перехода: человек видит «Заявка отправлена»
  if (quest && quest.status !== "done" && !kept) setKept(true);
  return quest && kept ? <Tracker /> : null;
}
