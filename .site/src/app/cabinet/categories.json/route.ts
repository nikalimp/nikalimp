import { getGalleryBase } from "@/lib/sites";

export const dynamic = "force-static";

export function GET() {
  return Response.json(getGalleryBase().niches);
}
