"use client";

import { useSyncExternalStore } from "react";
import { getQuest, getServerQuest, subscribeQuest } from "./quest";

/** Состояние квеста; на сервере и до гидратации — null. */
export const useQuest = () => useSyncExternalStore(subscribeQuest, getQuest, getServerQuest);
