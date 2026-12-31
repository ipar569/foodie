/**
 * The ranked place list shared by the browse pages: a city, a suburb, a cuisine or a dish in a city.
 */
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { AdSlot, adContent, shouldShowAdAt } from "@/components/AdSlot";
import { PlaceMap } from "@/components/PlaceMap";
import type { CityConfig, CountryConfig } from "@/config/regions";
import { browsePath, type BrowseTarget } from "@/lib/browse";
import { cityHref, cuisineHref, dishHref, placeHref, suburbHref } from "@/lib/links";
import { toPoints } from "@/lib/map";
import { RATING_LABELS } from "@/lib/ranking/score";
import {
  PAGE_SIZE,
  getCityOverview,
  hasDatabase,
  listCityPlaces,
  type Facet,
  type PlaceRow,
} from "@/lib/queries/city";

/** Page frame: the list on the left, how we rate and an ad on the right. */
export function BrowseLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-8 sm:px-6 sm:py-12 lg:grid-cols-[1fr_300px]">
      <div className="min-w-0">{children}</div>
      <aside className="space-y-6">
        <div className="rounded-xl border border-line p-4">
          <h2 className="font-semibold text-ink">How we rate</h2>
          <ul className="mt-2 space-y-1 text-sm text-body">
            {Object.entries(RATING_LABELS).map(([n, label]) => (
              <li key={n}>
                <span className="font-semibold text-brand">{n}</span> {label}
              </li>
            ))}
          </ul>
        </div>
        {adContent() && (
          <div className="hidden lg:block">
            <AdSlot variant="sidebar" />
          </div>
        )}
      </aside>
    </div>
  );
}

export function NoDatabase() {
  return (
    <p className="mt-8 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
      No database connected. Set <code>DATABASE_URL</code> and run <code>npm run db:seed</code> (see README).
    </p>
  );
}

export async function BrowseResults({
  country,
  city,
  target,
  page,
}: {
  country: CountryConfig;
  city: CityConfig;
  target: BrowseTarget;
  page: number;
}) {
  if (!hasDatabase()) return <NoDatabase />;

  const ref = { country: country.code, city: city.slug };
  const filter = target.kind === "city" ? {} : { [target.kind]: target.slug };
  const [overview, { rows, total }] = await Promise.all([
    getCityOverview(country.code, city.slug),
    listCityPlaces(country.code, city.slug, { ...filter, page }),
  ]);
  const active = (kind: BrowseTarget["kind"]) =>
    target.kind !== "city" && target.kind === kind ? target.slug : undefined;
  const anyScored = rows.some((r) => r.score != null);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const count = (n: number) => `${n.toLocaleString(country.locale)} ${n === 1 ? "place" : "places"}`;

  return (
    <>
      <p className="mt-2 text-body">
        {target.kind === "city" ? `${count(overview.total)} to eat in ${city.name}` : count(total)}
      </p>

      <FacetRow
        label="Cuisines"
        items={overview.cuisines}
        active={active("cuisine")}
        toHref={(s) => cuisineHref(ref, s)}
      />
      <FacetRow
        label="Dishes"
        items={overview.dishes}
        active={active("dish")}
        toHref={(s) => dishHref(ref, s)}
      />
      <FacetRow
        label="Suburbs"
        items={overview.suburbs}
        active={active("suburb")}
        toHref={(s) => suburbHref(ref, s)}
      />
      {target.kind !== "city" && (
        <Link href={cityHref(ref)} className="mt-3 inline-block text-sm text-brand hover:underline">
          All of {city.name}
        </Link>
      )}

      {!anyScored && rows.length > 0 && (
        <p className="mt-6 rounded-xl bg-orange-50 p-4 text-sm text-orange-900">
          Foodie Scores appear once reviews come in. Until then, places with the most complete info are listed
          first.
        </p>
      )}

      <PlaceMap points={toPoints(rows)} />

      {rows.length === 0 ? (
        <p className="mt-8 text-muted">
          No places found.
          {page > 1 && total > 0 && (
            <>
              {" "}
              <PageLink city={target.kind === "city"} href={browsePath(ref, target)}>
                Back to the first page
              </PageLink>
            </>
          )}
        </p>
      ) : (
        <ol className="mt-6 space-y-3">
          {rows.map((p, i) => (
            <Fragment key={p.shortId}>
              <PlaceCard place={p} />
              {adContent() && shouldShowAdAt(i) && (
                <li>
                  <AdSlot variant="in-feed" />
                </li>
              )}
            </Fragment>
          ))}
        </ol>
      )}

      {pages > 1 && page <= pages && (
        <nav className="mt-8 flex items-center justify-between text-sm" aria-label="Pagination">
          {page > 1 ? (
            <PageLink city={target.kind === "city"} href={browsePath(ref, target, page - 1)}>
              ← Previous
            </PageLink>
          ) : (
            <span />
          )}
          <span className="text-muted">
            Page {page} of {pages}
          </span>
          {page < pages ? (
            <PageLink city={target.kind === "city"} href={browsePath(ref, target, page + 1)}>
              Next →
            </PageLink>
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
      <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</h2>
      <ul className="mt-2 flex flex-wrap gap-2">
        {items.map((f) => (
          <li key={f.slug}>
            <Link
              href={toHref(f.slug)}
              aria-current={f.slug === active ? "page" : undefined}
              className={`inline-block rounded-full border px-3 py-1 text-sm transition ${
                f.slug === active
                  ? "border-brand bg-brand text-white"
                  : "border-line text-stone-700 hover:border-orange-400"
              }`}
            >
              {f.name} <span className={f.slug === active ? "text-orange-100" : "text-muted"}>{f.count}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * A link to another page of the same list. A city's pages are prerendered from their own routes
 * (the proxy rewrites `?page=`, src/lib/routing.ts), and the client router would reuse the page
 * it has for a change of query string alone, so those get a full page load: it comes straight from
 * the cache. Other lists read `?page` themselves, so a client-side Link works.
 */
function PageLink({ city, href, children }: { city: boolean; href: string; children: ReactNode }) {
  const className = "text-brand hover:underline";
  return city ? (
    <a href={href} className={className}>
      {children}
    </a>
  ) : (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

export function PlaceCard({ place: p }: { place: PlaceRow }) {
  const meta = [p.suburb, ...(p.cuisines.length ? p.cuisines.slice(0, 3) : p.venueTypes)]
    .filter(Boolean)
    .join(" · ");
  return (
    <li className="flex items-center gap-4 rounded-xl border border-line p-4">
      <div className="min-w-0 flex-1">
        <Link href={placeHref(p)} className="block truncate font-semibold text-ink hover:text-brand">
          {p.name}
        </Link>
        <p className="truncate text-sm text-muted">{meta}</p>
        {p.dishes.length > 0 && (
          <p className="mt-1 flex flex-wrap gap-1">
            {p.dishes.slice(0, 4).map((d) => (
              <span key={d} className="rounded bg-stone-100 px-1.5 py-0.5 text-xs text-body">
                {d}
              </span>
            ))}
          </p>
        )}
      </div>
      {p.score != null ? (
        <span className="text-xl font-bold text-brand">{p.score.toFixed(2)}</span>
      ) : (
        <span className="shrink-0 text-xs text-muted">Not rated yet</span>
      )}
    </li>
  );
}

export function ListSkeleton() {
  return (
    <div className="mt-6 space-y-3" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="h-[76px] animate-pulse rounded-xl bg-stone-100" />
      ))}
    </div>
  );
}
