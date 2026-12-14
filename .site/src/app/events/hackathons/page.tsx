import type { Metadata } from "next";
import { getEventSlice } from "@/lib/events";
import { metaDesc, metaTitle } from "@/lib/utils";
import { EventSlicePage } from "@/components/event-slice-page";

const slice = getEventSlice("hackathons")!;

export const metadata: Metadata = {
  title: metaTitle(slice.seoTitle),
  description: metaDesc(slice.description),
  alternates: { canonical: "/events/hackathons/" },
};

export default function HackathonsPage() {
  return <EventSlicePage slug="hackathons" />;
}
