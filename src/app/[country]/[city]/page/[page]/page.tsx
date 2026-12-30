/**
 * A city's pages after the first: the proxy renders `/nz/auckland?page=2` from
 * `/nz/auckland/page/2` (src/lib/routing.ts). Nothing links here; its canonical URL is the public one.
 */
import type { Metadata } from "next";
import { COUNTRIES } from "@/config/regions";
import { pageParam } from "@/lib/browse";
import { CityBrowsePage, cityBrowseMetadata } from "../../city-browse";

/** Page 2 of each live city is prerendered; later pages render from the shell when first asked for. */
export function generateStaticParams() {
  return COUNTRIES.flatMap((c) =>
    c.cities.filter((x) => x.live).map((x) => ({ country: c.code, city: x.slug, page: "2" })),
  );
}

export async function generateMetadata({
  params,
}: PageProps<"/[country]/[city]/page/[page]">): Promise<Metadata> {
  const { country, city, page } = await params;
  return cityBrowseMetadata(country, city, pageParam(page));
}

export default async function CityPageN({ params }: PageProps<"/[country]/[city]/page/[page]">) {
  const { country, city, page } = await params;
  return <CityBrowsePage country={country} city={city} page={pageParam(page)} />;
}
