/**
 * The home page's widgets (M1-12), one per id in src/config/home.ts. Each reads its own cached
 * query and streams in behind its own Suspense boundary, so the search box above works first.
 * A widget with nothing to show renders nothing. Full widget pages ("See all") come with M1-13.
 */
import Link from "next/link";
import type { ReactNode } from "react";
import type { WidgetId } from "@/config/home";
import type { HomeCity } from "@/lib/home";
import { cityHref, placeHref } from "@/lib/links";
import { listCityPlaces } from "@/lib/queries/city";
import { getEditorialLists } from "@/lib/queries/editorial";
import { listNewOpenings } from "@/lib/queries/openings";

/** How many places a widget shows. */
export const WIDGET_SIZE = 5;

export function HomeWidget({ id, city }: { id: WidgetId; city: HomeCity }) {
  switch (id) {
    case "top-places":
      return <TopPlaces city={city} />;
    case "new-openings":
      return <NewOpenings city={city} />;
    case "editorial-lists":
      return <EditorialLists city={city} />;
  }
}

export function WidgetSkeleton() {
  return <div className="h-48 animate-pulse rounded-2xl bg-stone-100" aria-hidden />;
}

function Widget({
  title,
  more,
  children,
}: {
  title: string;
  more?: { href: string; label: string };
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-line p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold text-ink">{title}</h2>
        {more && (
          <Link href={more.href} className="shrink-0 text-sm text-brand hover:underline">
            {more.label}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

type Row = { shortId: string; slug: string; name: string; suburb: string | null };

function PlaceList<T extends Row>({ rows, aside }: { rows: T[]; aside?: (r: T) => ReactNode }) {
  return (
    <ol className="mt-3 divide-y divide-line">
      {rows.map((r) => (
        <li key={r.shortId} className="flex items-baseline justify-between gap-3 py-2">
          <span className="min-w-0">
            <Link href={placeHref(r)} className="block truncate font-medium text-ink hover:text-brand">
              {r.name}
            </Link>
            {r.suburb && <span className="block truncate text-sm text-muted">{r.suburb}</span>}
          </span>
          {aside?.(r)}
        </li>
      ))}
    </ol>
  );
}

async function TopPlaces({ city }: { city: HomeCity }) {
  const { rows } = await listCityPlaces(city.country, city.city, {});
  if (rows.length === 0) return null;
  const top = rows.slice(0, WIDGET_SIZE);
  return (
    <Widget title={`Top places in ${city.name}`} more={{ href: cityHref(city), label: "See all" }}>
      <PlaceList
        rows={top}
        aside={(r) =>
          r.score != null ? <span className="font-bold text-brand">{r.score.toFixed(2)}</span> : null
        }
      />
    </Widget>
  );
}

async function NewOpenings({ city }: { city: HomeCity }) {
  const rows = await listNewOpenings(city.country, city.city, WIDGET_SIZE);
  if (rows.length === 0) return null;
  return (
    <Widget title={`New in ${city.name}`}>
      <PlaceList rows={rows} />
    </Widget>
  );
}

async function EditorialLists({ city }: { city: HomeCity }) {
  const lists = (await getEditorialLists(city.country, city.city)).filter((l) => l.places.length > 0);
  if (lists.length === 0) return null;
  return (
    <>
      {lists.map((l) => (
        <Widget key={l.slug} title={l.title}>
          <p className="mt-1 text-sm text-body">{l.blurb}</p>
          <PlaceList rows={l.places.slice(0, WIDGET_SIZE)} />
        </Widget>
      ))}
    </>
  );
}
