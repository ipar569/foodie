import { ImageResponse } from "next/og";
import { OG_SIZE, OgCard } from "@/components/OgCard";
import { DEFAULT_OG_IMAGE } from "@/lib/seo";

export const alt = DEFAULT_OG_IMAGE.alt;
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    <OgCard
      kicker="Dish-first food rankings"
      title="Find the best food, dish by dish."
      detail="Launching in New Zealand"
    />,
    size,
  );
}
