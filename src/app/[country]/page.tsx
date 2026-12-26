import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { COUNTRIES, getCountry } from "@/config/regions";
import { cityHref } from "@/lib/links";
import { pageMetadata } from "@/lib/seo";

export function generateStaticParams() {
  return COUNTRIES.map((c) => ({ country: c.code }));
}

export async function generateMetadata({ params }: PageProps<"/[country]">): Promise<Metadata> {
  const { country } = await params;
  const c = getCountry(country);
  if (!c) return {};
  const live = c.cities.filter((x) => x.live).map((x) => x.name);
  return pageMetadata({
    title: `${c.brand}: best food in ${c.name}, ranked`,
    description: `The best places and dishes across ${c.name}, ranked. Live now in ${live.join(", ")}.`,
    path: `/${c.code}`,
  });
}

export default async function CountryPage({ params }: PageProps<"/[country]">) {
  const { country } = await params;
  const c = getCountry(country);
  if (!c) notFound();

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <Breadcrumbs crumbs={[{ name: "Foodie", path: "/" }, { name: c.brand }]} path={`/${c.code}`} />
      <h1 className="mt-2 text-3xl font-bold text-ink">{c.brand}</h1>
      <p className="mt-2 text-body">Best places and dishes across {c.name}.</p>

      <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {c.cities.map((city) => (
          <li key={city.slug}>
            {city.live ? (
              <Link
                href={cityHref({ country: c.code, city: city.slug })}
                className="block rounded-xl border border-line p-4 font-medium text-ink hover:border-orange-400"
              >
                {city.name}
              </Link>
            ) : (
              <div className="rounded-xl border border-stone-100 p-4 text-muted">
                {city.name} <span className="text-xs">(coming soon)</span>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
