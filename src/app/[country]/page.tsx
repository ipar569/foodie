import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { COUNTRIES, getCountry } from "@/config/regions";

export function generateStaticParams() {
  return COUNTRIES.map((c) => ({ country: c.code }));
}

export async function generateMetadata({ params }: PageProps<"/[country]">): Promise<Metadata> {
  const { country } = await params;
  const c = getCountry(country);
  return c ? { title: `${c.brand}: best food, ranked`, description: `Best places and dishes in ${c.name}.` } : {};
}

export default async function CountryPage({ params }: PageProps<"/[country]">) {
  const { country } = await params;
  const c = getCountry(country);
  if (!c) notFound();

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <Link href="/" className="text-sm text-muted hover:text-brand">
        ← Foodie
      </Link>
      <h1 className="mt-2 text-3xl font-bold text-ink">{c.brand}</h1>
      <p className="mt-2 text-body">Best places and dishes across {c.name}.</p>

      <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {c.cities.map((city) => (
          <li key={city.slug}>
            {city.live ? (
              <Link
                href={`/${c.code}/${city.slug}`}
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
