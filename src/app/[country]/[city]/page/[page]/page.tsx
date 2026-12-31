/**
 * A city's page 2: the proxy renders `/nz/auckland?page=2` from `/nz/auckland/page/2`
 * (src/lib/routing.ts), and sends other page numbers here to a 404. Later pages render from
 * ../later/page.tsx. Nothing links here; its canonical URL is the public one.
 */
import type { Metadata } from "next";
import { COUNTRIES } from "@/config/regions";
import { pageParam } from "@/lib/browse";
import { CityBrowsePage, cityBrowseMetadata } from "../../city-browse";

/**
 * Page 2 of each live city, prerendered whole. Only page 2 is served from here: a shell for an
 * unlisted page number would be empty (the page number is a route param), and on Workers an empty
 * shell stays blank (docs/adr/0003-hosting.md).
 */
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
