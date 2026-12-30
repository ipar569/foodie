/**
 * Home, search first (M1-12): the search box with a location chip, quick chips for the city's
 * popular dishes and cuisines, then the city's widgets in the order src/config/home.ts gives.
 * The city comes from `?country=nz&city=wellington` (the chip sets it), else the default city:
 * src/app/page.tsx renders the default city, and the proxy renders `/?city=` from
 * src/app/home/[country]/[city]/page.tsx (src/lib/routing.ts), so every city's home is
 * prerendered whole. The search area follows the URL's city (src/components/home/HomeCity.tsx).
 */
import Link from "next/link";
import { Suspense } from "react";
import { HomeWidget, WidgetSkeleton } from "@/components/home/HomeWidget";
import { CitySync, HomeCityProvider, HomeSearchArea } from "@/components/home/HomeCity";
import { COUNTRIES } from "@/config/regions";
import { homeWidgets, type HomeCity } from "@/lib/home";
import { cuisineHref, dishHref } from "@/lib/links";
import { getCityOverview, hasDatabase } from "@/lib/queries/city";
import { pageMetadata } from "@/lib/seo";

/** One metadata for every city's home: they all live at `/`. */
export const homeMetadata = pageMetadata({
  title: "Foodie: find the best food, dish by dish",
  description:
    "Trusted rankings of places and dishes: find the best spots for a dish, a cuisine or a suburb. Launching in New Zealand.",
  path: "/",
});

/** How many quick chips of each kind. */
const QUICK_CHIPS = 6;

export function HomePage({ city }: { city: HomeCity }) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <h1 className="text-4xl font-bold tracking-tight text-ink sm:text-5xl">
        Find the best food, dish by dish.
      </h1>
      <p className="mt-3 max-w-2xl text-lg text-body">
        Trusted rankings for places and dishes near you: what&apos;s new, what&apos;s trending, and
        what&apos;s genuinely the best.
      </p>

      <HomeCityProvider initial={city}>
        <HomeSearchArea />
        <CityHome city={city} />
      </HomeCityProvider>

      <section className="mt-16">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Browse by region</h2>
        <ul className="mt-4 grid gap-4 sm:grid-cols-2">
          {COUNTRIES.map((c) => (
            <li key={c.code}>
              <Link
                href={`/${c.code}`}
                className="block rounded-2xl border border-line p-6 transition hover:border-orange-400 hover:shadow-sm"
              >
                <span className="text-xl font-semibold text-ink">{c.brand}</span>
                <span className="mt-1 block text-muted">
                  {c.cities
                    .filter((x) => x.live)
                    .map((x) => x.name)
                    .join(", ")}{" "}
                  live now
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function CityHome({ city }: { city: HomeCity }) {
  return (
    <>
      <CitySync city={city} />
      {hasDatabase() && (
        <>
          <Suspense fallback={<div className="mt-5 h-16" aria-hidden />}>
            <QuickChips city={city} />
          </Suspense>
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {homeWidgets(city).map((id) => (
              <Suspense key={id} fallback={<WidgetSkeleton />}>
                <HomeWidget id={id} city={city} />
              </Suspense>
            ))}
          </div>
        </>
      )}
    </>
  );
}

async function QuickChips({ city }: { city: HomeCity }) {
  const { dishes, cuisines } = await getCityOverview(city.country, city.city);
  const chips = [
    ...dishes
      .slice(0, QUICK_CHIPS)
      .map((d) => ({ key: `dish:${d.slug}`, name: d.name, href: dishHref(city, d.slug) })),
    ...cuisines
      .slice(0, QUICK_CHIPS)
      .map((c) => ({ key: `cuisine:${c.slug}`, name: c.name, href: cuisineHref(city, c.slug) })),
  ];
  if (chips.length === 0) return null;
  return (
    <nav aria-label={`Popular in ${city.name}`} className="mt-5">
      <ul className="flex flex-wrap gap-2">
        {chips.map((x) => (
          <li key={x.key}>
            <Link
              href={x.href}
              className="inline-block rounded-full border border-line px-3 py-1 text-sm text-stone-700 transition hover:border-orange-400"
            >
              {x.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
