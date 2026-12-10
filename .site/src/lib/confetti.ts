/**
 * Хлопушка с конфетти: два залпа от точки (обычно — от нажатой кнопки) на холсте поверх страницы.
 * Без библиотек и внешних скриптов. При prefers-reduced-motion ничего не делает.
 */
const COLORS = ["#f43f5e", "#f59e0b", "#10b981", "#3b82f6", "#a855f7", "#facc15"];

type Piece = { x: number; y: number; vx: number; vy: number; w: number; h: number; r: number; vr: number; color: string; round: boolean };

export function fireConfetti(origin?: { x: number; y: number }) {
  if (typeof window === "undefined") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = window.innerWidth;
  const H = window.innerHeight;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  Object.assign(canvas.style, { position: "fixed", inset: "0", width: "100%", height: "100%", pointerEvents: "none", zIndex: "110" });
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.remove();
    return;
  }
  ctx.scale(dpr, dpr);

  const ox = origin?.x ?? W / 2;
  const oy = origin?.y ?? H * 0.7;
  const pieces: Piece[] = [];
  const burst = (count: number, spread: number, power: number) => {
    for (let i = 0; i < count; i++) {
      // Конус вверх: -90° ± spread
      const angle = (-90 + (Math.random() - 0.5) * spread) * (Math.PI / 180);
      const speed = power * (0.55 + Math.random() * 0.6);
      pieces.push({
        x: ox,
        y: oy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 5,
        r: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.35,
        color: COLORS[(Math.random() * COLORS.length) | 0],
        round: Math.random() < 0.25,
      });
    }
  };
  burst(70, 70, 15);
  setTimeout(() => burst(50, 110, 12), 140);

  const start = performance.now();
  const life = 2600;
  function frame(now: number) {
    const t = now - start;
    ctx!.clearRect(0, 0, W, H);
    const fade = t > life - 600 ? Math.max(0, (life - t) / 600) : 1;
    for (const p of pieces) {
      p.vx *= 0.985;
      p.vy = p.vy * 0.985 + 0.32;
      p.x += p.vx;
      p.y += p.vy;
      p.r += p.vr;
      ctx!.save();
      ctx!.globalAlpha = fade;
      ctx!.translate(p.x, p.y);
      ctx!.rotate(p.r);
      ctx!.fillStyle = p.color;
      if (p.round) {
        ctx!.beginPath();
        ctx!.arc(0, 0, p.h / 2, 0, Math.PI * 2);
        ctx!.fill();
      } else {
        // «Переворот» бумажки: ширина пульсирует
        ctx!.fillRect(-p.w / 2, -p.h / 2, p.w * Math.abs(Math.cos(p.r * 2)), p.h);
      }
      ctx!.restore();
    }
    if (t < life) requestAnimationFrame(frame);
    else canvas.remove();
  }
  requestAnimationFrame(frame);
}

/** Центр элемента — точка залпа. */
export function originOf(el: Element | null | undefined) {
  if (!el) return undefined;
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}
