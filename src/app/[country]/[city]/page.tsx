import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { BrowseLayout, BrowseResults, ListSkeleton } from "@/components/CityBrowse";
import { COUNTRIES, getCity, getCountry } from "@/config/regions";
import {
  browseDescription,
  browseHeading,
  browsePath,
  browseTitle,
  pageParam,
  type BrowseTarget,
} from "@/lib/browse";
import { getCityOverview, hasDatabase } from "@/lib/queries/city";
import { pageMetadata } from "@/lib/seo";

const CITY: BrowseTarget = { kind: "city" };

export function generateStaticParams() {
  return COUNTRIES.flatMap((c) =>
    c.cities.filter((x) => x.live).map((x) => ({ country: c.code, city: x.slug })),
  );
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/[country]/[city]">): Promise<Metadata> {
  const { country, city } = await params;
  const c = getCountry(country);
  const ci = getCity(country, city);
  if (!c || !ci?.live) return {};
  const page = pageParam((await searchParams).page);
  const total = hasDatabase() ? (await getCityOverview(c.code, ci.slug)).total : 0;
  return pageMetadata({
    title: browseTitle(ci.name, CITY, page),
    description: browseDescription(ci.name, CITY, total, c.locale),
    path: browsePath({ country: c.code, city: ci.slug }, CITY, page),
  });
}

export default async function CityPage({ params, searchParams }: PageProps<"/[country]/[city]">) {
  const { country, city } = await params;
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
        {searchParams.then((sp) => (
          <BrowseResults country={c} city={ci} target={CITY} page={pageParam(sp.page)} />
        ))}
      </Suspense>
    </BrowseLayout>
  );
}
