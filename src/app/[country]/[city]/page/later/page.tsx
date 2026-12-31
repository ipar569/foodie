/**
 * A city's pages from 3 on: the proxy renders `/nz/auckland?page=3` from
 * `/nz/auckland/page/later?page=3` (src/lib/routing.ts). The shell (heading, breadcrumbs) is
 * prerendered for each live city and the page number is read at request time, so a page number
 * nobody has asked for yet still gets the city's shell. Nothing links here; its canonical URL is the
 * public one.
 */
import type { Metadata } from "next";
import { COUNTRIES } from "@/config/regions";
import { pageParam } from "@/lib/browse";
import { CityBrowsePage, cityBrowseMetadata } from "../../city-browse";

type Props = PageProps<"/[country]/[city]/page/later">;

export function generateStaticParams() {
  return COUNTRIES.flatMap((c) =>
    c.cities.filter((x) => x.live).map((x) => ({ country: c.code, city: x.slug })),
  );
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { country, city } = await params;
  return cityBrowseMetadata(country, city, pageParam((await searchParams).page));
}

export default async function CityLaterPage({ params, searchParams }: Props) {
  const { country, city } = await params;
  return <CityBrowsePage country={country} city={city} page={searchParams.then((sp) => pageParam(sp.page))} />;
}
