import { Check, X } from "lucide-react";
import { ConsultationBanner } from "@/components/booking-modal";
import { Container, Eyebrow, Section } from "@/components/container";

const COMPARISON_ROWS = [
  {
    criterion: "Текст и индексация",
    usual: "Конструктор, текст спрятан в скриптах, скорость 45⁠–⁠65 по PageSpeed",
    ours: "Весь текст в чистом HTML на Next.js, PageSpeed 90+, мгновенный обход роботами",
  },
  {
    criterion: "Видимость в нейросетях",
    usual: "Нет Schema.org и llms.txt, AI-боты часто заблокированы хостингом",
    ours: "Полная JSON-LD разметка, llms.txt, открытый robots.txt и прямые ответы для цитирования",
  },
  {
    criterion: "Трафик и контент",
    usual: "Сделали и забыли — без рекламы сайт не приводит ни одной заявки",
    ours: "Семантика, программные страницы и контент-завод растят органику каждый месяц",
  },
  {
    criterion: "Прозрачность и цифры",
    usual: "Разрозненные отчёты раз в квартал или просто «всё работает»",
    ours: "Личный кабинет: клики, показы, аудит, чеклист роста и лента работы ИИ-агентов",
  },
  {
    criterion: "После запуска",
    usual: "Любая правка — новая смета и поиск подрядчика",
    ours: "Первый год администрирования и SEO/GEO/AEO-продвижения включён в стоимость",
  },
];

export function PositioningSection() {
  return (
    <Section id="positioning" className="scroll-mt-14 border-t bg-card">
      <Container>
        <div className="mx-auto max-w-3xl text-center">
          <Eyebrow>Технологии</Eyebrow>
          <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            Сайты, которые приводят заявки из поиска и ответов нейросетей
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
            Мы объединяем разработку AI-Ready сайта и продвижение в одном продукте: с первого дня площадка собрана так, чтобы её понимали клиенты, Яндекс, Google, Алиса AI и ChatGPT, а первый год администрирования уже входит в цену.
          </p>
        </div>

        {/* Таблица сравнения: Обычный сайт vs AI-Ready сайт NikAlimp */}
        <div className="mt-10 overflow-x-auto rounded-2xl border bg-background">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b bg-muted/40">
                <th className="p-4 font-medium text-muted-foreground">Критерий</th>
                <th className="p-4 font-medium text-muted-foreground">Обычный сайт на конструкторе</th>
                <th className="p-4 font-semibold text-brand">AI-Ready сайт</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {COMPARISON_ROWS.map((r) => (
                <tr key={r.criterion} className="align-top">
                  <td className="p-4 font-medium">{r.criterion}</td>
                  <td className="p-4 text-muted-foreground">
                    <span className="inline-flex items-start gap-2">
                      <X className="mt-0.5 size-4 shrink-0 text-red-500/80" aria-hidden="true" />
                      <span>{r.usual}</span>
                    </span>
                  </td>
                  <td className="p-4">
                    <span className="inline-flex items-start gap-2 font-medium text-foreground">
                      <Check className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      <span>{r.ours}</span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div id="consultation" className="mt-10 scroll-mt-16">
          <ConsultationBanner />
        </div>
      </Container>
    </Section>
  );
}
