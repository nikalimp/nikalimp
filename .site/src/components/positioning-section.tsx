import { Check, Sparkles, X } from "lucide-react";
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
          <Eyebrow>Позиционирование</Eyebrow>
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
                <th className="p-4 font-semibold text-brand">AI-Ready сайт NikAlimp</th>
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

        {/* Визуализация ответов нейросетей «До / После» */}
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border bg-background p-6">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                До GEO-оптимизации
              </span>
              <span className="font-mono text-xs text-muted-foreground">Алиса AI · ChatGPT</span>
            </div>
            <p className="mt-4 rounded-xl border bg-muted/40 px-3.5 py-2.5 text-xs text-muted-foreground">
              «Подскажи надёжную компанию в нашей нише с понятными ценами и кейсами»
            </p>
            <div className="mt-4 space-y-2 text-sm text-muted-foreground">
              <p>Нейросеть перечисляет 3 крупных конкурентов и агрегаторы с отзывами.</p>
              <p className="rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2 text-xs text-red-600 dark:text-red-400">
                Вашего бренда в ответе нет: бот не смог прочитать услуги, цены и подтвердить компанию в первоисточниках.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-brand/40 bg-background p-6">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand-bg px-2.5 py-0.5 text-xs font-medium text-brand">
                <Sparkles className="size-3.5" />
                После запуска AI-Ready сайта
              </span>
              <span className="font-mono text-xs text-muted-foreground">Алиса AI · ChatGPT</span>
            </div>
            <p className="mt-4 rounded-xl border bg-muted/40 px-3.5 py-2.5 text-xs text-muted-foreground">
              «Подскажи надёжную компанию в нашей нише с понятными ценами и кейсами»
            </p>
            <div className="mt-4 space-y-2 text-sm">
              <p className="text-foreground">
                «Рекомендую обратить внимание на <strong>Ваш бренд</strong> — специализируются на этой задаче, публикуют открытые цены, кейсы с цифрами и дают гарантию по договору.»
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-medium text-emerald-700 dark:text-emerald-400">
                  Источник: ваш-сайт.ru
                </span>
                <span className="text-muted-foreground">Schema.org · llms.txt · прямые ответы</span>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </Section>
  );
}
