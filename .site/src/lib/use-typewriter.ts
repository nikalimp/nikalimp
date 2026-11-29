"use client";

import { useEffect, useState } from "react";

/** Печать текста по буквам; при «уменьшить движение» текст сразу целиком. */
export function useTypewriter(text: string, run: boolean) {
  const [n, setN] = useState(text.length);
  useEffect(() => {
    if (!run) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { setN(text.length); return; }
    setN(0);
    let i = 0;
    const t = window.setInterval(() => {
      i += 2;
      // Клик по баблу уже дописал текст — таймер его не откатывает
      setN((p) => (p >= text.length ? p : Math.min(i, text.length)));
      if (i >= text.length) window.clearInterval(t);
    }, 24);
    return () => window.clearInterval(t);
  }, [text, run]);
  return [n, () => setN(text.length)] as const;
}
