const logos: { src: string; alt: string; width: number; height: number; square?: boolean; wide?: boolean }[] = [
  { src: "/logos/yango.svg", width: 540, height: 200, alt: "Yango" },
  { src: "/logos/rmk.svg", width: 612, height: 332, alt: "РМК" },
  { src: "/logos/the-village.svg", width: 570, height: 206, alt: "The Village" },
  { src: "/logos/fonte.svg", width: 580, height: 225, alt: "Fonte" },
  { wide: true, src: "/logos/astana-hub.svg", width: 532, height: 83, alt: "Astana Hub" },
  { src: "/logos/staya.svg", width: 628, height: 133, alt: "Стая" },
  { src: "/logos/toples.svg", width: 650, height: 170, alt: "Топлес" },
  { square: true, src: "/logos/hog.svg", width: 580, height: 470, alt: "HOG" },
  { src: "/logos/slkrd.svg", width: 520, height: 246, alt: "Slkrd" },
  { square: true, src: "/logos/osmisle.svg", width: 610, height: 610, alt: "O’Smisle" },
];

// Бегущая строка логотипов по схеме Marquee из Magic UI: несколько одинаковых групп,
// каждая сдвигается на свою ширину + отступ — петля бесшовная, анимируется только transform (GPU).
// Края растворяются наложенными градиентами, а не mask-image: маска перерисовывалась каждый кадр и давала рывки.
const REPEAT = 4;

export function LogoMarquee() {
  return (
    <div className="marquee mt-14 sm:mt-16" aria-label="Клиенты и партнёры">
      {Array.from({ length: REPEAT }, (_, k) => (
        <ul key={k} className="marquee-group" aria-hidden={k > 0 ? true : undefined}>
          {logos.map((l) => (
            <li key={l.src}>
              <img src={l.src} width={l.width} height={l.height} alt={k === 0 ? l.alt : ""} loading="lazy" decoding="async" draggable={false} className={l.square ? "logo-square" : l.wide ? "logo-wide" : undefined} />
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}
