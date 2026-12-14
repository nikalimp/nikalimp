import type { Metadata } from "next";
import { getEventSlice } from "@/lib/events";
import { metaDesc, metaTitle } from "@/lib/utils";
import { EventSlicePage } from "@/components/event-slice-page";

const slice = getEventSlice("it")!;

export const metadata: Metadata = {
  title: metaTitle(slice.seoTitle),
  description: metaDesc(slice.description),
  alternates: { canonical: "/events/it/" },
};

export default function ItEventsPage() {
  return <EventSlicePage slug="it" />;
}
