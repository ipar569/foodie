/**
 * Home for a city: the proxy renders `/?country=nz&city=wellington` from here (src/lib/routing.ts),
 * so each city's home is prerendered whole instead of reading the query string per request.
 * Nothing links here; its canonical URL is the public one.
 */
import { HomePage, homeMetadata } from "@/components/home/HomePage";
import { homeCity, liveCities } from "@/lib/home";

export const metadata = homeMetadata;

export function generateStaticParams() {
  return liveCities().map(({ country, city }) => ({ country, city }));
}

export default async function CityHomePage({ params }: PageProps<"/home/[country]/[city]">) {
  return <HomePage city={homeCity(await params)} />;
}
