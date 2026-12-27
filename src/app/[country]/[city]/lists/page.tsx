/**
 * A city's editorial lists (M1-13): hand-picked places, written in content/lists/. Each links to
 * its full page. Cached for an hour per city.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { BrowseLayout, ListSkeleton, NoDatabase } from "@/components/CityBrowse";
import { liveCity, liveCityParams, type LiveCity } from "@/lib/cityPage";
import { cityHref, listHref, listsHref } from "@/lib/links";
import { hasDatabase } from "@/lib/queries/city";
import { getEditorialLists } from "@/lib/queries/editorial";
import { pageMetadata } from "@/lib/seo";

type Props = PageProps<"/[country]/[city]/lists">;

export const generateStaticParams = liveCityParams;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { country, city } = await params;
  const r = liveCity(country, city);
  if (!r) return {};
  const lists = hasDatabase() ? await getEditorialLists(r.c.code, r.ci.slug) : [];
  return pageMetadata({
    title: `Lists for ${r.ci.name}: hand-picked places | Foodie`,
    description: `Hand-picked lists of the best places to eat in ${r.ci.name}, written by the Foodie team.`,
    path: listsHref(r.ref),
    noindex: lists.length === 0,
  });
}

export default function ListsPage({ params }: Props) {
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
        <ListsContent params={params} />
      </Suspense>
    </BrowseLayout>
  );
}

/** Reads the URL inside the Suspense boundary, so navigating here shows the skeleton at once. */
async function ListsContent({ params }: { params: Props["params"] }) {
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
          { name: "Lists" },
        ]}
        path={listsHref(ref)}
      />
      <h1 className="mt-2 text-3xl font-bold text-ink">Lists for {ci.name}</h1>
      <p className="mt-2 text-body">
        Places we picked by hand, for when a ranking isn&apos;t the whole story.
      </p>
      <Suspense fallback={<ListSkeleton />}>
        <AllLists city={r} />
      </Suspense>
    </>
  );
}

async function AllLists({ city: { c, ci, ref } }: { city: LiveCity }) {
  if (!hasDatabase()) return <NoDatabase />;
  const lists = await getEditorialLists(c.code, ci.slug);
  if (lists.length === 0) return <p className="mt-8 text-muted">No lists for {ci.name} yet.</p>;
  return (
    <ul className="mt-6 space-y-3">
      {lists.map((l) => (
        <li key={l.slug} className="rounded-xl border border-line p-4">
          <Link href={listHref(ref, l.slug)} className="text-lg font-semibold text-ink hover:text-brand">
            {l.title}
          </Link>
          <p className="mt-1 text-sm text-body">{l.blurb}</p>
          <p className="mt-1 text-sm text-muted">
            {l.places.length} {l.places.length === 1 ? "place" : "places"}:{" "}
            {l.places
              .slice(0, 3)
              .map((p) => p.name)
              .join(", ")}
            {l.places.length > 3 ? "…" : ""}
          </p>
        </li>
      ))}
    </ul>
  );
}
