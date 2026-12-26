import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment, Suspense } from "react";
import { AdSlot, shouldShowAdAt } from "@/components/AdSlot";
import { PlaceMap } from "@/components/PlaceMap";
import { SearchBox } from "@/components/SearchBox";
import { COUNTRIES, getCity, getCountry } from "@/config/regions";
import { placeHref } from "@/lib/links";
import { toPoints } from "@/lib/map";
import { RATING_LABELS } from "@/lib/ranking/score";
import {
  PAGE_SIZE,
  cleanSlug,
  getCityOverview,
  hasDatabase,
  listCityPlaces,
  type Facet,
  type PlaceRow,
} from "@/lib/queries/city";

export function generateStaticParams() {
  return COUNTRIES.flatMap((c) => c.cities.filter((x) => x.live).map((x) => ({ country: c.code, city: x.slug })));
}

export async function generateMetadata({ params }: PageProps<"/[country]/[city]">): Promise<Metadata> {
  const { country, city } = await params;
  const ci = getCity(country, city);
  return ci ? { title: `Best food in ${ci.name}: top places & dishes | Foodie` } : {};
}

export default async function CityPage({ params, searchParams }: PageProps<"/[country]/[city]">) {
  const { country, city } = await params;
  const c = getCountry(country);
  const ci = getCity(country, city);
  if (!c || !ci || !ci.live) notFound();

  return (
    <main className="mx-auto grid w-full max-w-6xl flex-1 gap-8 px-6 py-12 lg:grid-cols-[1fr_300px]">
      <div className="min-w-0">
        <Link href={`/${c.code}`} className="text-sm text-stone-500 hover:text-orange-600">
          ← {c.brand}
        </Link>
        <h1 className="mt-2 text-3xl font-bold text-stone-900">Best food in {ci.name}</h1>
        <SearchBox country={c.code} city={ci.slug} cityName={ci.name} />

        <Suspense fallback={<ListSkeleton />}>
          <CityResults country={c.code} city={ci.slug} cityName={ci.name} searchParams={searchParams} />
        </Suspense>

        <p className="mt-10 text-xs text-stone-400">
          Place data ©{" "}
          <a href="https://www.openstreetmap.org/copyright" className="underline" rel="noopener">
            OpenStreetMap contributors
          </a>{" "}
          (ODbL).
        </p>
      </div>

      <aside className="space-y-6">
        <div className="rounded-xl border border-stone-200 p-4">
          <h2 className="font-semibold text-stone-900">How we rate</h2>
          <ul className="mt-2 space-y-1 text-sm text-stone-600">
            {Object.entries(RATING_LABELS).map(([n, label]) => (
              <li key={n}>
                <span className="font-semibold text-orange-600">{n}</span> {label}
              </li>
            ))}
          </ul>
        </div>
        <div className="hidden lg:block">
          <AdSlot variant="sidebar" />
        </div>
      </aside>
    </main>
  );
}

async function CityResults({
  country,
  city,
  cityName,
  searchParams,
}: {
  country: string;
  city: string;
  cityName: string;
  searchParams: PageProps<"/[country]/[city]">["searchParams"];
}) {
  const sp = await searchParams;

  if (!hasDatabase()) {
    return (
      <p className="mt-8 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
        No database connected. Set <code>DATABASE_URL</code> and run <code>npm run db:seed</code> (see README).
      </p>
    );
  }

  const cuisine = cleanSlug(sp.cuisine);
  const dish = cleanSlug(sp.dish);
  const page = Math.max(1, Number.parseInt(typeof sp.page === "string" ? sp.page : "1", 10) || 1);

  const [overview, { rows, total }] = await Promise.all([
    getCityOverview(country, city),
    listCityPlaces(country, city, { cuisine, dish, page }),
  ]);

  const base = `/${country}/${city}`;
  const href = (q: { cuisine?: string; dish?: string; page?: number }) => {
    const u = new URLSearchParams();
    if (q.cuisine) u.set("cuisine", q.cuisine);
    if (q.dish) u.set("dish", q.dish);
    if (q.page && q.page > 1) u.set("page", String(q.page));
    const s = u.toString();
    return s ? `${base}?${s}` : base;
  };

  const activeSlug = cuisine ?? dish;
  const activeName =
    overview.cuisines.find((x) => x.slug === cuisine)?.name ??
    overview.dishes.find((x) => x.slug === dish)?.name ??
    // Filter not among the top facets (e.g. "ramen"): derive a readable name from the slug.
    activeSlug?.replace(/-/g, " ").replace(/^\w/, (ch) => ch.toUpperCase());
  const anyScored = rows.some((r) => r.score != null);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <p className="mt-2 text-stone-600">
        {overview.total.toLocaleString("en-NZ")} places to eat in {cityName}
        {activeName ? (
          <>
            {" · "}
            <span className="font-medium text-stone-900">
              {total.toLocaleString("en-NZ")} {activeName}
            </span>
          </>
        ) : null}
      </p>

      <FacetRow label="Cuisines" items={overview.cuisines} active={cuisine} toHref={(s) => href({ cuisine: s })} />
      <FacetRow label="Dishes" items={overview.dishes} active={dish} toHref={(s) => href({ dish: s })} />
      {(cuisine || dish) && (
        <Link href={base} className="mt-3 inline-block text-sm text-orange-600 hover:underline">
          Clear filter
        </Link>
      )}

      {!anyScored && rows.length > 0 && (
        <p className="mt-6 rounded-xl bg-orange-50 p-4 text-sm text-orange-900">
          Foodie Scores appear once reviews come in. Until then, places with the most complete info are listed first.
        </p>
      )}

      <PlaceMap points={toPoints(rows)} />

      {rows.length === 0 ? (
        <p className="mt-8 text-stone-500">No places found.</p>
      ) : (
        <ol className="mt-6 space-y-3">
          {rows.map((p, i) => (
            <Fragment key={p.shortId}>
              <PlaceCard place={p} />
              {shouldShowAdAt(i) && (
                <li>
                  <AdSlot variant="in-feed" />
                </li>
              )}
            </Fragment>
          ))}
        </ol>
      )}

      {pages > 1 && (
        <nav className="mt-8 flex items-center justify-between text-sm" aria-label="Pagination">
          {page > 1 ? (
            <Link href={href({ cuisine, dish, page: page - 1 })} className="text-orange-600 hover:underline">
              ← Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-stone-500">
            Page {page} of {pages}
          </span>
          {page < pages ? (
            <Link href={href({ cuisine, dish, page: page + 1 })} className="text-orange-600 hover:underline">
              Next →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </>
  );
}

function FacetRow({
  label,
  items,
  active,
  toHref,
}: {
  label: string;
  items: Facet[];
  active?: string;
  toHref: (slug: string) => string;
}) {
  if (items.length === 0) return null;
  return (
    <div className="mt-5">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-stone-500">{label}</h2>
      <ul className="mt-2 flex flex-wrap gap-2">
        {items.map((f) => (
          <li key={f.slug}>
            <Link
              href={toHref(f.slug)}
              className={`inline-block rounded-full border px-3 py-1 text-sm transition ${
                f.slug === active
                  ? "border-orange-500 bg-orange-500 text-white"
                  : "border-stone-200 text-stone-700 hover:border-orange-400"
              }`}
            >
              {f.name} <span className={f.slug === active ? "text-orange-100" : "text-stone-400"}>{f.count}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PlaceCard({ place: p }: { place: PlaceRow }) {
  const meta = [p.suburb, ...(p.cuisines.length ? p.cuisines.slice(0, 3) : p.venueTypes)].filter(Boolean).join(" · ");
  return (
    <li className="flex items-center gap-4 rounded-xl border border-stone-200 p-4">
      <div className="min-w-0 flex-1">
        <Link href={placeHref(p)} className="block truncate font-semibold text-stone-900 hover:text-orange-600">
          {p.name}
        </Link>
        <p className="truncate text-sm text-stone-500">{meta}</p>
        {p.dishes.length > 0 && (
          <p className="mt-1 flex flex-wrap gap-1">
            {p.dishes.slice(0, 4).map((d) => (
              <span key={d} className="rounded bg-stone-100 px-1.5 py-0.5 text-xs text-stone-600">
                {d}
              </span>
            ))}
          </p>
        )}
      </div>
      {p.score != null ? (
        <span className="text-xl font-bold text-orange-600">{p.score.toFixed(2)}</span>
      ) : (
        <span className="shrink-0 text-xs text-stone-400">Not rated yet</span>
      )}
    </li>
  );
}

function ListSkeleton() {
  return (
    <div className="mt-6 space-y-3" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="h-[76px] animate-pulse rounded-xl bg-stone-100" />
      ))}
    </div>
  );
}
