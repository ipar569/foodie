/**
 * A city's browse page, shared by its first page (./page.tsx, prerendered whole), page 2
 * (./page/[page]/page.tsx, prerendered whole) and later pages (./page/later/page.tsx, which reads
 * the page number at request time). The proxy renders `?page=<n>` from them: src/lib/routing.ts.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { BrowseLayout, BrowseResults, ListSkeleton } from "@/components/CityBrowse";
import { getCity, getCountry } from "@/config/regions";
import { browseDescription, browseHeading, browsePath, browseTitle, type BrowseTarget } from "@/lib/browse";
import { getCityOverview, hasDatabase } from "@/lib/queries/city";
import { pageMetadata } from "@/lib/seo";

const CITY: BrowseTarget = { kind: "city" };

export async function cityBrowseMetadata(country: string, city: string, page: number): Promise<Metadata> {
  const c = getCountry(country);
  const ci = getCity(country, city);
  if (!c || !ci?.live) return {};
  const total = hasDatabase() ? (await getCityOverview(c.code, ci.slug)).total : 0;
  return pageMetadata({
    title: browseTitle(ci.name, CITY, page),
    description: browseDescription(ci.name, CITY, total, c.locale),
    path: browsePath({ country: c.code, city: ci.slug }, CITY, page),
  });
}

/**
 * `page` is a promise on the later-pages route: everything but the results is then in the shell
 * prerendered for the city, and only the results wait for the page number.
 */
export function CityBrowsePage({
  country,
  city,
  page,
}: {
  country: string;
  city: string;
  page: number | Promise<number>;
}) {
  const c = getCountry(country);
  const ci = getCity(country, city);
  if (!c || !ci || !ci.live) notFound();

  return (
    <BrowseLayout>
      <Breadcrumbs
        crumbs={[{ name: "Foodie", path: "/" }, { name: c.brand, path: `/${c.code}` }, { name: ci.name }]}
        path={browsePath({ country: c.code, city: ci.slug }, CITY)}
      />
      <h1 className="mt-2 text-3xl font-bold text-ink">{browseHeading(ci.name, CITY)}</h1>
      <Suspense fallback={<ListSkeleton />}>
        {typeof page === "number" ? (
          <BrowseResults country={c} city={ci} target={CITY} page={page} />
        ) : (
          page.then((n) => <BrowseResults country={c} city={ci} target={CITY} page={n} />)
        )}
      </Suspense>
    </BrowseLayout>
  );
}
