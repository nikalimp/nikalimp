import type { Metadata } from "next";
import { getEventSlice } from "@/lib/events";
import { metaDesc, metaTitle } from "@/lib/utils";
import { EventSlicePage } from "@/components/event-slice-page";

const slice = getEventSlice("marketing")!;

export const metadata: Metadata = {
  title: metaTitle(slice.seoTitle),
  description: metaDesc(slice.description),
  alternates: { canonical: "/events/marketing/" },
};

export default function MarketingEventsPage() {
  return <EventSlicePage slug="marketing" />;
}
