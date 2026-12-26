import { ImageResponse } from "next/og";
import { OG_SIZE, OgCard } from "@/components/OgCard";
import { parsePlaceParam } from "@/lib/links";
import { hasDatabase } from "@/lib/queries/city";
import { getPlace } from "@/lib/queries/place";

export const alt = "Place on Foodie";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const parsed = parsePlaceParam((await params).slug);
  const place = parsed && hasDatabase() ? await getPlace(parsed.shortId) : null;
  if (!place) {
    return new ImageResponse(<OgCard kicker="Foodie" title="Find the best food, dish by dish." />, size);
  }
  const kinds = [...place.cuisines, ...place.venueTypes].map((c) => c.name).slice(0, 3);
  const where = [place.suburb?.name, place.city?.name].filter(Boolean).join(", ");
  const detail =
    place.score != null ? `Foodie Score ${place.score.toFixed(2)}` : kinds.join(" · ") || undefined;
  return new ImageResponse(<OgCard kicker={where || "Foodie"} title={place.name} detail={detail} />, size);
}
