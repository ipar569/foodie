import type { Metadata } from "next";
import { COUNTRIES } from "@/config/regions";
import { CityBrowsePage, cityBrowseMetadata } from "./city-browse";

/** A city's first page, prerendered whole; `?page=2` and on render ./page/[page]/page.tsx. */
export function generateStaticParams() {
  return COUNTRIES.flatMap((c) =>
    c.cities.filter((x) => x.live).map((x) => ({ country: c.code, city: x.slug })),
  );
}

export async function generateMetadata({ params }: PageProps<"/[country]/[city]">): Promise<Metadata> {
  const { country, city } = await params;
  return cityBrowseMetadata(country, city, 1);
}

export default async function CityPage({ params }: PageProps<"/[country]/[city]">) {
  const { country, city } = await params;
  return <CityBrowsePage country={country} city={city} page={1} />;
}
