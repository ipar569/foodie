/**
 * New openings in a city (M1-13): the full page behind the home page widget. Places that opened,
 * or that a catalogue refresh first found, in the last NEW_OPENING_DAYS days; see
 * src/lib/queries/openings.ts. Cached for an hour per city.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { BrowseLayout, ListSkeleton, NoDatabase } from "@/components/CityBrowse";
import { formatDay, liveCity, liveCityParams, type LiveCity } from "@/lib/cityPage";
import { cityHref, newOpeningsHref, placeHref } from "@/lib/links";
import { hasDatabase } from "@/lib/queries/city";
import { listNewOpenings, NEW_OPENING_DAYS } from "@/lib/queries/openings";
import { pageMetadata } from "@/lib/seo";

/** More than a city opens in NEW_OPENING_DAYS, so the page is the whole list. */
const MAX_NEW = 200;

type Props = PageProps<"/[country]/[city]/new">;

export const generateStaticParams = liveCityParams;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { country, city } = await params;
  const r = liveCity(country, city);
  if (!r) return {};
  const rows = hasDatabase() ? await listNewOpenings(r.c.code, r.ci.slug, MAX_NEW) : [];
  return pageMetadata({
    title: `New in ${r.ci.name}: places opened in the last ${NEW_OPENING_DAYS} days | Foodie`,
    description: `New places to eat in ${r.ci.name}, newest first: openings from the last ${NEW_OPENING_DAYS} days.`,
    path: newOpeningsHref(r.ref),
    // Right after a fresh import there are none: nothing worth a search result.
    noindex: rows.length === 0,
  });
}

export default function NewOpeningsPage({ params }: Props) {
  return (
    <BrowseLayout>
      <Suspense
        fallback={
          <>
            <div className="h-4 w-48 animate-pulse rounded bg-stone-100" aria-hidden />
            <div className="mt-3 h-9 w-2/3 animate-pulse rounded bg-stone-100" aria-hidden />
            <ListSkeleton />
          </>
        }
      >
        <NewOpeningsContent params={params} />
      </Suspense>
    </BrowseLayout>
  );
}

/** Reads the URL inside the Suspense boundary, so navigating here shows the skeleton at once. */
async function NewOpeningsContent({ params }: { params: Props["params"] }) {
  const { country, city } = await params;
  const r = liveCity(country, city);
  if (!r) notFound();
  const { c, ci, ref } = r;
  return (
    <>
      <Breadcrumbs
        crumbs={[
          { name: "Foodie", path: "/" },
          { name: c.brand, path: `/${c.code}` },
          { name: ci.name, path: cityHref(ref) },
          { name: "New" },
        ]}
        path={newOpeningsHref(ref)}
      />
      <h1 className="mt-2 text-3xl font-bold text-ink">New in {ci.name}</h1>
      <p className="mt-2 text-body">
        Places that opened in the last {NEW_OPENING_DAYS} days, or that we found in that time, newest first.
      </p>
      <Suspense fallback={<ListSkeleton />}>
        <NewOpeningsList city={r} />
      </Suspense>
    </>
  );
}

async function NewOpeningsList({ city: { c, ci } }: { city: LiveCity }) {
  if (!hasDatabase()) return <NoDatabase />;
  const rows = await listNewOpenings(c.code, ci.slug, MAX_NEW);
  if (rows.length === 0)
    return (
      <p className="mt-8 text-muted">
        No new openings in {ci.name} in the last {NEW_OPENING_DAYS} days.
      </p>
    );
  return (
    <ol className="mt-6 space-y-3">
      {rows.map((p) => (
        <li key={p.shortId} className="flex items-center gap-4 rounded-xl border border-line p-4">
          <div className="min-w-0 flex-1">
            <Link href={placeHref(p)} className="block truncate font-semibold text-ink hover:text-brand">
              {p.name}
            </Link>
            {p.suburb && <p className="truncate text-sm text-muted">{p.suburb}</p>}
          </div>
          <span className="shrink-0 text-sm text-muted">
            {p.openedOnKnown ? "Opened" : "On Foodie since"} {formatDay(p.since, c.locale)}
          </span>
        </li>
      ))}
    </ol>
  );
}
