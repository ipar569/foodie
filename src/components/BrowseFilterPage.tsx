/**
 * The suburb, cuisine and dish pages of a city (M1-11): one implementation, three routes.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { BrowseLayout, BrowseResults, ListSkeleton, NoDatabase } from "@/components/CityBrowse";
import { RecordView } from "@/components/RecordView";
import { getCity, getCountry } from "@/config/regions";
import {
  browseDescription,
  browseHeading,
  browsePath,
  browseTitle,
  pageParam,
  type BrowseTarget,
} from "@/lib/browse";
import { cityHref } from "@/lib/links";
import { getBrowseName, hasDatabase, listCityPlaces, type BrowseKind } from "@/lib/queries/city";
import { cleanSlug } from "@/lib/slug";
import { pageMetadata } from "@/lib/seo";

type Params = Promise<{ country: string; city: string; slug: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** The page's country, city and target; null when any is unknown. `target` is null with no database. */
async function resolve(kind: BrowseKind, params: Params) {
  const { country, city, slug: raw } = await params;
  const c = getCountry(country);
  const ci = getCity(country, city);
  const slug = cleanSlug(raw);
  if (!c || !ci?.live || !slug) return null;
  if (!hasDatabase()) return { c, ci, target: null };
  const name = await getBrowseName(kind, c.code, ci.slug, slug);
  if (!name) return null;
  const target: BrowseTarget = { kind, slug, name };
  return { c, ci, target };
}

export async function browseFilterMetadata(
  kind: BrowseKind,
  params: Params,
  searchParams: SearchParams,
): Promise<Metadata> {
  const r = await resolve(kind, params);
  if (!r?.target) return {};
  const { c, ci, target } = r;
  const page = pageParam((await searchParams).page);
  const { total } = await listCityPlaces(c.code, ci.slug, { [kind]: target.slug });
  return pageMetadata({
    title: browseTitle(ci.name, target, page),
    description: browseDescription(ci.name, target, total, c.locale),
    path: browsePath({ country: c.code, city: ci.slug }, target, page),
    // A suburb, cuisine or dish with no open places here: nothing worth a search result.
    noindex: total === 0,
  });
}

export function BrowseFilterPage({
  kind,
  params,
  searchParams,
}: {
  kind: BrowseKind;
  params: Params;
  searchParams: SearchParams;
}) {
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
        <FilterContent kind={kind} params={params} searchParams={searchParams} />
      </Suspense>
    </BrowseLayout>
  );
}

async function FilterContent({
  kind,
  params,
  searchParams,
}: {
  kind: BrowseKind;
  params: Params;
  searchParams: SearchParams;
}) {
  const r = await resolve(kind, params);
  if (!r) notFound();
  if (!r.target) return <NoDatabase />;
  const { c, ci, target } = r;
  const ref = { country: c.code, city: ci.slug };
  const page = pageParam((await searchParams).page);

  return (
    <>
      {kind === "dish" && <RecordView event={{ type: "view", dish: target.slug, ...ref }} />}
      <Breadcrumbs
        crumbs={[
          { name: "Foodie", path: "/" },
          { name: c.brand, path: `/${c.code}` },
          { name: ci.name, path: cityHref(ref) },
          { name: target.name },
        ]}
        path={browsePath(ref, target)}
      />
      <h1 className="mt-2 text-3xl font-bold text-ink">{browseHeading(ci.name, target)}</h1>
      <BrowseResults country={c} city={ci} target={target} page={page} />
    </>
  );
}
