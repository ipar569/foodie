import type { Metadata } from "next";
import Link from "next/link";
import { COUNTRIES } from "@/config/regions";

export const metadata: Metadata = { title: "Page not found | Foodie" };

/** Any unmatched URL, and notFound() outside a segment with its own not-found page. */
export default function NotFound() {
  const cities = COUNTRIES.flatMap((c) =>
    c.cities.filter((x) => x.live).map((x) => ({ href: `/${c.code}/${x.slug}`, name: x.name })),
  );
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
      <p className="text-sm font-semibold text-brand">404</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink sm:text-4xl">Page not found</h1>
      <p className="mt-3 max-w-xl text-body">
        This page doesn&apos;t exist, or its link has changed. Try the search box above, or browse a city.
      </p>
      <ul className="mt-6 flex flex-wrap gap-3">
        <li>
          <Link
            href="/"
            className="inline-block rounded-full bg-brand px-4 py-2 font-medium text-white hover:bg-brand-strong"
          >
            Go to the home page
          </Link>
        </li>
        {cities.map((c) => (
          <li key={c.href}>
            <Link
              href={c.href}
              className="inline-block rounded-full border border-line px-4 py-2 text-ink hover:border-orange-400"
            >
              Best food in {c.name}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
