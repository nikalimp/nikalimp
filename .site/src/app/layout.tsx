import { readFileSync } from "node:fs";
import { join } from "node:path";
import { metaDesc } from "@/lib/utils";
import type { Metadata } from "next";
import "@fontsource-variable/inter/wght.css";
import "./globals.css";
import { site } from "@/lib/site";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { ScrollToTop } from "@/components/scroll-to-top";
import { HackerQuest } from "@/components/hacker-quest";
import { JsonLd } from "@/components/json-ld";
import { graph, orgSchema, personSchema } from "@/lib/schema";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: site.title, template: `%s — ${site.name}` },
  description: metaDesc(site.description),
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "ru_RU",
    siteName: site.name,
    title: site.title,
    description: metaDesc(site.description),
    url: site.url,
    images: [{ url: "/blog/how-to-get-into-chatgpt-answers/cover.jpg", width: 2400, height: 1260, alt: "Продвижение сайта в ответах нейросетей" }],
  },
  robots: { index: true, follow: true },
};

// Яндекс Метрика, счётчик 113548506
const metrikaId = 113548506;
// Запускаем атрибуцию и Метрику только после отдельного согласия.
const metrikaScript = `(function(){
  function start(){
    if (!document.cookie.split("; ").includes("nk_analytics=yes") || window.ym) return;
    ${readFileSync(join(process.cwd(), "src/lib/lead-source.inline.js"), "utf8")}
    (function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};m[i].l=1*new Date();for(var j=0;j<document.scripts.length;j++){if(document.scripts[j].src===r){return;}}k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})(window,document,'script','https://mc.yandex.ru/metrika/tag.js?id=${metrikaId}','ym');ym(${metrikaId},'init',{ssr:true,webvisor:true,clickmap:true,ecommerce:"dataLayer",referrer:"",url:location.origin+location.pathname,accurateTrackBounce:true,trackLinks:true});
  }
  addEventListener("analytics-accepted", start);
  start();
})()`;

// Подсветка рамки карточки за курсором: только CSS-переменные, контент не трогает
const spotlightScript = `document.addEventListener('pointermove',function(e){var c=e.target.closest&&e.target.closest('.card');if(!c)return;var r=c.getBoundingClientRect();c.style.setProperty('--mx',(e.clientX-r.left)+'px');c.style.setProperty('--my',(e.clientY-r.top)+'px')},{passive:true});`;

const themeScript = `(function(){try{var t=localStorage.getItem('theme');var d=t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches;if(d)document.documentElement.classList.add('dark')}catch(e){}})()`;


export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" suppressHydrationWarning data-scroll-behavior="smooth">
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: metrikaScript }} />
        <JsonLd data={graph({ "@type": "WebSite", "@id": `${site.url}/#website`, url: site.url, name: site.name, inLanguage: "ru-RU", publisher: { "@id": `${site.url}/#org` }, potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: `${site.url}/search/?q={search_term_string}` }, "query-input": "required name=search_term_string" } }, orgSchema, personSchema)} />
      </head>
      <body className="flex min-h-screen flex-col">
        <ScrollToTop />
        <Header />
        <main className="flex-1">{children}</main>
        <Footer />
        <HackerQuest />
        <script dangerouslySetInnerHTML={{ __html: spotlightScript }} />
      </body>
    </html>
  );
}
