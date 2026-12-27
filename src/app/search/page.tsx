/**
 * Search results (M1-06): places matching the text, narrowed by cuisine, dish, suburb and
 * "open now", as a list or a map. Kept out of search engines (noindex here, disallowed in
 * robots.ts): every query would be a thin page of its own.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { io } from "next/cache";
import { Suspense } from "react";
import { ListSkeleton, NoDatabase, PlaceCard } from "@/components/CityBrowse";
import { FilterForm } from "@/components/FilterForm";
import { ResultsView } from "@/components/ResultsView";
import { SearchBox } from "@/components/SearchBox";
import { getCity, getCountry } from "@/config/regions";
import { isPublicHoliday, localTime } from "@/lib/hours";
import { searchHref, type SearchLinkFilters } from "@/lib/links";
import { toPoints } from "@/lib/map";
import { getSearchFacets, hasDatabase, type Facet } from "@/lib/queries/city";
import { search, SEARCH_PAGE_SIZE } from "@/lib/search";
import { parseSearchPageParams, type SearchPageState } from "@/lib/search/params";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ searchParams }: PageProps<"/search">): Promise<Metadata> {
  const r = parseSearchPageParams(await searchParams);
  const cityName = r.ok ? getCity(r.state.city.country, r.state.city.city)?.name : undefined;
  const title =
    !r.ok || !cityName ? "Search" : r.state.q ? `“${r.state.q}” in ${cityName}` : `Search ${cityName}`;
  return pageMetadata({
    title: `${title} | Foodie`,
    description: "Search places, dishes, cuisines and suburbs on Foodie.",
    path: "/search",
    noindex: true,
  });
}

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <Suspense
        fallback={
          <>
            <div className="h-9 w-2/3 animate-pulse rounded bg-stone-100" aria-hidden />
            <ListSkeleton />
          </>
        }
      >
        <SearchContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function SearchContent({ searchParams }: { searchParams: PageProps<"/search">["searchParams"] }) {
  const r = parseSearchPageParams(await searchParams);
  if (!r.ok) notFound();
  const { state } = r;
  const c = getCountry(state.city.country)!;
  const ci = getCity(c.code, state.city.city)!;

  const heading = state.q ? `Results for “${state.q}” in ${ci.name}` : `Places in ${ci.name}`;
  if (!hasDatabase()) {
    return (
      <>
        <h1 className="text-3xl font-bold text-ink">{heading}</h1>
        <NoDatabase />
      </>
    );
  }

  // Open now is worked out at request time, in the city's time zone. On a public holiday we
  // don't guess (src/lib/hours/status.ts), so the filter is dropped with a note.
  await io();
  const at = localTime(new Date(), c.timezone);
  const holiday = state.openNow && isPublicHoliday(c.code, ci.slug, at.date);
  const openAt = state.openNow && !holiday ? { day: at.day, minute: at.minute } : undefined;

  const [facets, results] = await Promise.all([
    getSearchFacets(c.code, ci.slug),
    search(state.q, {
      ...state.city,
      cuisine: state.cuisine,
      dish: state.dish,
      suburb: state.suburb,
      openAt,
      page: state.page,
    }),
  ]);
  const { rows, total, page } = results;
  const pages = Math.max(1, Math.ceil(total / SEARCH_PAGE_SIZE));
  const filters: SearchLinkFilters = {
    cuisine: state.cuisine,
    dish: state.dish,
    suburb: state.suburb,
    openNow: state.openNow,
  };
  const hrefWith = (f: SearchLinkFilters) => searchHref(state.city, state.q, f);
  const count = `${total.toLocaleString(c.locale)} ${total === 1 ? "place" : "places"}`;

  return (
    <>
      <h1 className="text-3xl font-bold text-ink">{heading}</h1>
      <SearchBox
        key={`${state.city.city}:${state.q}`}
        country={c.code}
        city={ci.slug}
        cityName={ci.name}
        defaultQuery={state.q}
        landmarkLabel="Search again"
        className="mt-4 w-full max-w-xl"
      />

      <Filters state={state} facets={facets} cities={c.cities.filter((x) => x.live)} country={c.code} />
      <ActiveFilters state={state} facets={facets} hrefWith={hrefWith} filters={filters} />

      <p className="mt-4 text-body" role="status">
        {count}
      </p>
      {holiday && (
        <p className="mt-3 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
          It&apos;s a public holiday in {ci.name}, when opening hours often change, so we can&apos;t say
          what&apos;s open now. This list isn&apos;t narrowed to open places: check with the venue.
        </p>
      )}
      {openAt && (
        <p className="mt-2 text-sm text-muted">
          Open now goes by listed opening hours; places without them are left out.
        </p>
      )}

      {rows.length === 0 ? (
        <div className="mt-8 text-muted">
          <p>No places match.</p>
          {page > 1 && total > 0 ? (
            <Link href={hrefWith(filters)} className="text-brand hover:underline">
              Back to the first page
            </Link>
          ) : (
            (state.cuisine || state.dish || state.suburb || state.openNow) && (
              <Link href={hrefWith({})} className="text-brand hover:underline">
                Clear the filters
              </Link>
            )
          )}
        </div>
      ) : (
        <ResultsView points={toPoints(rows)}>
          <ol className="mt-4 space-y-3">
            {rows.map((p) => (
              <PlaceCard key={p.shortId} place={p} />
            ))}
          </ol>
        </ResultsView>
      )}

      {pages > 1 && page <= pages && (
        <nav className="mt-8 flex items-center justify-between text-sm" aria-label="Pagination">
          {page > 1 ? (
            <Link href={hrefWith({ ...filters, page: page - 1 })} className="text-brand hover:underline">
              ← Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-muted">
            Page {page} of {pages}
          </span>
          {page < pages ? (
            <Link href={hrefWith({ ...filters, page: page + 1 })} className="text-brand hover:underline">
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

const selectClass =
  "mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-orange-200";

function Filters({
  state,
  facets,
  cities,
  country,
}: {
  state: SearchPageState;
  facets: { cuisines: Facet[]; dishes: Facet[]; suburbs: Facet[] };
  cities: { slug: string; name: string }[];
  country: string;
}) {
  const select = (name: "cuisine" | "dish" | "suburb", label: string, items: Facet[]) => (
    <div>
      <label htmlFor={`filter-${name}`} className="block text-sm font-medium text-body">
        {label}
      </label>
      <select id={`filter-${name}`} name={name} defaultValue={state[name] ?? ""} className={selectClass}>
        <option value="">Any</option>
        {items.map((f) => (
          <option key={f.slug} value={f.slug}>
            {f.name}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <FilterForm className="mt-6 grid gap-4 rounded-2xl border border-line p-4 sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto_auto] lg:items-end">
      <input type="hidden" name="q" value={state.q} />
      <input type="hidden" name="country" value={country} />
      <div>
        <label htmlFor="filter-city" className="block text-sm font-medium text-body">
          City
        </label>
        <select id="filter-city" name="city" defaultValue={state.city.city} className={selectClass}>
          {cities.map((x) => (
            <option key={x.slug} value={x.slug}>
              {x.name}
            </option>
          ))}
        </select>
      </div>
      {select("cuisine", "Cuisine", facets.cuisines)}
      {select("dish", "Dish", facets.dishes)}
      {select("suburb", "Suburb", facets.suburbs)}
      <label className="flex items-center gap-2 py-2 text-sm font-medium text-body">
        <input
          type="checkbox"
          name="open"
          value="1"
          defaultChecked={state.openNow}
          className="size-4 accent-orange-600"
        />
        Open now
      </label>
      <button
        type="submit"
        className="rounded-full border border-line px-4 py-2 text-sm font-medium text-stone-700 hover:border-orange-400"
      >
        Apply
      </button>
    </FilterForm>
  );
}

function ActiveFilters({
  state,
  facets,
  filters,
  hrefWith,
}: {
  state: SearchPageState;
  facets: { cuisines: Facet[]; dishes: Facet[]; suburbs: Facet[] };
  filters: SearchLinkFilters;
  hrefWith: (f: SearchLinkFilters) => string;
}) {
  const name = (items: Facet[], slug: string) => items.find((f) => f.slug === slug)?.name ?? slug;
  const chips: { label: string; href: string }[] = [];
  if (state.cuisine)
    chips.push({
      label: name(facets.cuisines, state.cuisine),
      href: hrefWith({ ...filters, cuisine: undefined }),
    });
  if (state.dish)
    chips.push({ label: name(facets.dishes, state.dish), href: hrefWith({ ...filters, dish: undefined }) });
  if (state.suburb)
    chips.push({
      label: name(facets.suburbs, state.suburb),
      href: hrefWith({ ...filters, suburb: undefined }),
    });
  if (state.openNow) chips.push({ label: "Open now", href: hrefWith({ ...filters, openNow: false }) });
  if (chips.length === 0) return null;

  return (
    <ul className="mt-4 flex flex-wrap gap-2" aria-label="Filters in use">
      {chips.map((x) => (
        <li key={x.label}>
          <Link
            href={x.href}
            className="inline-flex items-center gap-1 rounded-full border border-brand bg-orange-50 px-3 py-1 text-sm text-orange-900 hover:bg-orange-100"
          >
            {x.label} <span aria-hidden>×</span>
            <span className="sr-only">(remove filter)</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
