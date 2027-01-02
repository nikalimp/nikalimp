// План развития сайта на 12 месяцев: одна колонка по центру. Модули — те же, что в кабинете клиента (cabinetProducts).
const ROADMAP = [
  { period: "1 месяц", title: "Фундамент", text: "Запускаем сайт и открываем кабинет. Подключаем Метрику, Яндекс Вебмастер, Search Console и Bing. Первый аудит фиксирует точку старта.", modules: ["Аудит", "Аналитика", "Заявки"] },
  { period: "2 месяц", title: "Спрос и конкуренты", text: "Собираем запросы ваших клиентов и проверяем, кто уже отвечает на них в поиске. Каждая группа запросов получает свою страницу.", modules: ["Ключи", "Конкуренты"] },
  { period: "3 месяц", title: "Контент-завод", text: "Блог начинает выходить по плану: темы из реальных запросов, факты о вашей компании, обложки и анонсы в каналах.", modules: ["Контент-завод"] },
  { period: "4⁠–⁠5 месяц", title: "Коллекции", text: "Добавляем глоссарий, каталог или сравнения под вашу нишу. Такие страницы приводят людей по точным запросам.", modules: ["Коллекции", "Карта сайта"] },
  { period: "6 месяц", title: "Замер в нейросетях", text: "Сравниваем ответы нейросетей с первым месяцем. Смотрим, какие источники они цитируют, и публикуем материалы на этих площадках.", modules: ["Аудит", "Отчёты"] },
  { period: "7⁠–⁠8 месяц", title: "Новые источники заявок", text: "При необходимости подключаем дайджест новостей отрасли и поиск запросов клиентов в Telegram-чатах.", modules: ["Новости", "Сигналы"] },
  { period: "9⁠–⁠10 месяц", title: "Рост конверсии", text: "Дорабатываем страницы, у которых есть показы, но мало переходов и заявок. Переносим на ваш сайт приёмы, которые сработали на других наших проектах.", modules: ["Аналитика", "Заявки"] },
  { period: "11⁠–⁠12 месяц", title: "Итоги года", text: "Сравниваем трафик, заявки и видимость с первым месяцем. Показываем, что окупилось, и собираем план на следующий год.", modules: ["Отчёты"] },
];

export function GrowthRoadmap({ className = "" }: { className?: string }) {
  return (
    <div className={className}>
      <ol className="mx-auto max-w-2xl" aria-label="План развития на 12 месяцев">
        {ROADMAP.map((s, i) => (
          <li key={s.period} className="flex flex-col items-center text-center">
            {i > 0 && <span aria-hidden="true" className="my-4 h-10 w-px bg-gradient-to-b from-border to-brand" />}
            <p className="rounded-full border border-brand/40 bg-brand-bg px-3 py-1 font-mono text-xs font-semibold text-brand">{s.period}</p>
            <h3 className="mt-3 text-lg font-semibold">{s.title}</h3>
            <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">{s.text}</p>
            <ul className="mt-3 flex flex-wrap justify-center gap-1.5" aria-label="Модули этапа">
              {s.modules.map((m) => <li key={m} className="rounded-md border bg-background px-2 py-0.5 text-xs">{m}</li>)}
            </ul>
          </li>
        ))}
      </ol>
      <p className="mx-auto mt-8 max-w-xl text-center text-sm text-muted-foreground">
        Это примерный план: порядок этапов и набор модулей подбираем под ваш сайт. Каждую неделю проверяем, что страницы открываются, формы работают, а роботы поиска и нейросетей видят сайт.
      </p>
    </div>
  );
}
