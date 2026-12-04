const checks = [
  { label: "Скорость", result: "Есть что улучшить", detail: "Крупные изображения замедляют загрузку." },
  { label: "Индексация", result: "Нужна правка", detail: "Главная страница закрыта тегом noindex." },
  { label: "Доступ для нейросетей", result: "В порядке", detail: "Сервер отвечает ботам, текст виден без JavaScript." },
];

export function AuditReportPreview() {
  return (
    <section aria-labelledby="audit-report-example" className="mx-auto mt-8 w-full max-w-3xl rounded-xl border bg-card p-4 text-left sm:p-6">
      <h2 id="audit-report-example" className="text-lg font-semibold">Пример отчёта</h2>
      <dl className="mt-4 grid gap-3 sm:grid-cols-3">
        {checks.map((check) => (
          <div key={check.label} className="space-y-1 rounded-lg border bg-background p-3">
            <dt className="text-sm font-semibold">{check.label}</dt>
            <dd className="text-sm leading-relaxed text-muted-foreground">
              <span className="font-medium text-foreground">{check.result}.</span>{" "}
              {check.detail}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 border-l-2 border-brand pl-3 text-sm leading-relaxed">
        <strong className="font-semibold">Что исправить первым.</strong>{" "}
        Убрать тег noindex с главной страницы, чтобы поисковики могли её индексировать.
      </p>
    </section>
  );
}
