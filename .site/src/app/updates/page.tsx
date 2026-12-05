import type { Metadata } from "next";
import { Container, Section } from "@/components/container";
import { JsonLd } from "@/components/json-ld";
import { site } from "@/lib/site";
import { siteUpdates } from "@/lib/site-updates";

const title = "Обновления сайта и личного кабинета";
const description = "История изменений сайта NikAlimp с октября 2026 года: личный кабинет, бесплатные инструменты, библиотеки, кейсы и другие выпуски.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/updates/" },
  openGraph: { title, description, url: "/updates/" },
};

const dateFormat = new Intl.DateTimeFormat("ru", { dateStyle: "long", timeZone: "UTC" });

export default function UpdatesPage() {
  return (
    <Section className="pt-12 sm:pt-16">
      <JsonLd data={{ "@context": "https://schema.org", "@type": "CollectionPage", url: `${site.url}/updates/`, name: title, description, inLanguage: "ru-RU" }} />
      <Container className="max-w-3xl">
        <h1 className="text-balance text-4xl font-semibold tracking-tight sm:text-5xl">Обновления</h1>
        <p className="mt-4 text-lg text-muted-foreground">История изменений сайта и личного кабинета NikAlimp с октября 2026 года.</p>
        <p className="mt-3">
          <a href="/backlog/" className="text-brand underline underline-offset-4">Что дальше — в бэклоге</a>
        </p>
        <ol className="mt-10 border-t">
          {siteUpdates.map(({ date, title, changes }) => (
            <li key={date} className="grid gap-2 border-b py-6 sm:grid-cols-[10rem_1fr] sm:gap-4">
              <time className="text-sm text-muted-foreground sm:pt-1" dateTime={date}>{dateFormat.format(new Date(date))}</time>
              <div>
                <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
                <ul className="mt-2 list-disc space-y-1 pl-5 leading-relaxed text-muted-foreground">
                  {changes.map((change) => <li key={change}>{change}</li>)}
                </ul>
              </div>
            </li>
          ))}
        </ol>
      </Container>
    </Section>
  );
}
