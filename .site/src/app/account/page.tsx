import type { Metadata } from "next";
import { Container } from "@/components/container";
import { AccountApp } from "@/components/account/account-app";
import { getContentPlan } from "@/lib/content-plan";
import { getGalleryBase } from "@/lib/sites";

export const metadata: Metadata = {
  title: "Личный кабинет",
  description: "Личный кабинет клиента nikalimp.ru: аналитика SEO и GEO, бесплатные аудиты сайта, сбор семантики и контент-завод.",
  robots: { index: false, follow: false },
  alternates: { canonical: "/account/" },
};

export default function AccountPage() {
  return (
    <Container className="py-6">
      <AccountApp categories={getGalleryBase().niches} contentPlan={getContentPlan()} />
    </Container>
  );
}
