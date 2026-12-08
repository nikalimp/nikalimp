import type { Metadata } from "next";
import Link from "next/link";
import { getDigests } from "@/lib/digests";
import { formatDate } from "@/lib/posts";
import { Container, Section } from "@/components/container";
import { JsonLd } from "@/components/json-ld";
import { breadcrumbs, graph } from "@/lib/schema";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Новостной дайджест: ИИ, веб, гаджеты и венчур каждый день",
  description: "Ежедневный разбор 41 первоисточника по ИИ, вебу, SEO/GEO, гаджетам, роботам и венчуру — без дублей и рекламы, со ссылками на оригиналы.",
  alternates: { canonical: "/digest/" },
};

export default function DigestIndex() {
  const all = getDigests();
  return (
    <>
      <JsonLd data={graph(breadcrumbs([{ name: "Главная", path: "/" }, { name: "Новостной дайджест", path: "/digest/" }]))} />
      <Section className="pt-12">
        <Container className="max-w-3xl">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl text-center mx-auto text-balance">Новостной дайджест</h1>
          <p className="mt-3 text-muted-foreground text-center mx-auto max-w-2xl">
            Каждый день анализируем 41 первоисточник про ИИ, веб, SEO/GEO, гаджеты, роботов и венчур. Дубли одного события объединяем в один сюжет и оставляем ссылки на оригиналы.
          </p>
          {all.length === 0 ? (
            <p className="mt-10 text-center text-muted-foreground">Свежий выпуск готовится к публикации.</p>
          ) : (
            <ul className="mt-10 divide-y border-y">
              {all.map((d) => (
                <li key={d.slug}>
                  <Link href={`/digest/${d.slug}/`} className="group flex flex-col gap-4 py-5 sm:flex-row sm:items-center">
                    {d.cover && (
                      <img src={d.cover} alt="" loading="lazy" referrerPolicy="no-referrer" className="aspect-[16/9] w-full shrink-0 rounded-lg border object-cover sm:w-44" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-muted-foreground">
                        {formatDate(d.date)}
                        {d.count > 0 && <> · {d.count} сюж.</>}
                      </p>
                      <h2 className="mt-1 text-lg font-semibold leading-snug group-hover:text-brand">{d.title}</h2>
                      <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{d.description}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <div className="prose-site mt-14">
            <h2>Как собирается выпуск</h2>
            <p>
              Каждый день автоматический сборщик забирает свежие публикации из 41 первоисточника: официальных блогов компаний, профильных тех-медиа и независимых аналитиков. Рекламные подборки со скидками и пересказы чужих новостей в выпуск не попадают.
            </p>
            <p>
              Затем ИИ-агент читает материалы за сутки, объединяет дубли одного события в один сюжет и собирает структурированную статью на русском языке. У каждого сюжета есть суть, практический вывод и ссылка на первоисточник.
            </p>
            <h2>Структура выпуска</h2>
            <ul>
              <li><strong>Главное за день</strong> — 3⁠–⁠5 ключевых событий, которые меняют рынок.</li>
              <li><strong>ИИ и модели</strong> — релизы моделей, агенты, исследования, чипы и регулирование.</li>
              <li><strong>Веб, дизайн и SEO/GEO</strong> — новости веб-платформ, поиска, AI Overviews и интерфейсов.</li>
              <li><strong>Гаджеты и роботы</strong> — устройства, носимая электроника и робототехника.</li>
              <li><strong>Венчур и стартапы</strong> — раунды, фонды и тренды продуктового рынка.</li>
              <li><strong>Китай</strong> — модели, чипы и технологический рынок Китая отдельно от западной повестки.</li>
              <li><strong>Россия и СНГ</strong> — локальные компании, сервисы, сделки и стартапы региона.</li>
            </ul>
            <h2>Откуда берутся новости</h2>
            <p>
              Компании и платформы: OpenAI, Anthropic, Google DeepMind, Google AI, Google Search Central, NVIDIA, Mistral, Hugging Face, Vercel, Apple, Samsung. Медиа: Wired, Ars Technica, Bloomberg, IEEE Spectrum, MIT Technology Review, The Robot Report, Search Engine Roundtable, Smashing Magazine, SCMP, TechCrunch, Sifted, Rozetked, «Хабр», «Ведомости», Digital Business. Авторы и фонды: Simon Willison, Import AI, One Useful Thing, Benedict Evans, Platformer, ChinAI, Y Combinator, a16z, Sequoia, Greylock, Antler.
            </p>
            <h2>Частые вопросы</h2>
            <h3>Зачем читать дайджест, а не сами издания?</h3>
            <p>Дайджест экономит время. За 5 минут вы видите главное из 41 первоисточника без повторов и сразу понимаете, какие оригиналы стоит открыть целиком.</p>
            <h3>Как часто выходят выпуски?</h3>
            <p>Каждый день. Каждый выпуск получает отдельную страницу с датой и архивом всех сюжетов.</p>
            <h3>Кто отвечает за отбор?</h3>
            <p>Список источников и правила отбора задаёт {site.person}. ИИ-агент очищает поток от дублей и рекламы, а затем собирает единую статью по гибридной структуре.</p>
          </div>
        </Container>
      </Section>
    </>
  );
}
