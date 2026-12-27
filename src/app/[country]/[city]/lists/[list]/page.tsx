/**
 * One editorial list (M1-13), in its order, with each pick's note. The full page behind the home
 * page widget. Places are read from the database (src/lib/queries/editorial.ts), cached for an
 * hour per city; unknown list slugs are a 404 from src/proxy.ts.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { BrowseLayout, ListSkeleton, NoDatabase } from "@/components/CityBrowse";
import { ScoreBadge } from "@/components/home/WidgetFrame";
import { listsForCity } from "@/lib/editorial";
import { EDITORIAL_LISTS } from "@/lib/editorial/lists";
import { liveCity } from "@/lib/cityPage";
import { cityHref, listHref, listsHref, placeHref } from "@/lib/links";
import { hasDatabase } from "@/lib/queries/city";
import { getEditorialList } from "@/lib/queries/editorial";
import { pageMetadata } from "@/lib/seo";
import { cleanSlug } from "@/lib/slug";

type Props = PageProps<"/[country]/[city]/lists/[list]">;

export function generateStaticParams() {
  return EDITORIAL_LISTS.filter((l) => liveCity(l.country, l.city)).map((l) => ({
    country: l.country,
    city: l.city,
    list: l.slug,
  }));
}

/** The city and the bundled list the params name; null when either is unknown. */
async function resolve(params: Props["params"]) {
  const { country, city, list } = await params;
  const r = liveCity(country, city);
  const slug = cleanSlug(list);
  const file =
    r && slug ? listsForCity(EDITORIAL_LISTS, r.c.code, r.ci.slug).find((l) => l.slug === slug) : null;
  return r && file ? { ...r, file } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await resolve(params);
  if (!r) return {};
  return pageMetadata({
    title: `${r.file.title} | Foodie`,
    description: r.file.blurb,
    path: listHref(r.ref, r.file.slug),
  });
}

export default function ListPage({ params }: Props) {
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
        <ListContent params={params} />
      </Suspense>
    </BrowseLayout>
  );
}

/** Reads the URL inside the Suspense boundary, so navigating here shows the skeleton at once. */
async function ListContent({ params }: { params: Props["params"] }) {
  const r = await resolve(params);
  if (!r) notFound();
  const { c, ci, ref, file } = r;
  return (
    <>
      <Breadcrumbs
        crumbs={[
          { name: "Foodie", path: "/" },
          { name: c.brand, path: `/${c.code}` },
          { name: ci.name, path: cityHref(ref) },
          { name: "Lists", path: listsHref(ref) },
          { name: file.title },
        ]}
        path={listHref(ref, file.slug)}
      />
      <h1 className="mt-2 text-3xl font-bold text-ink">{file.title}</h1>
      <p className="mt-2 max-w-2xl text-body">{file.blurb}</p>
      <Suspense fallback={<ListSkeleton />}>
        <ListPlaces country={c.code} city={ci.slug} slug={file.slug} />
      </Suspense>
    </>
  );
}

async function ListPlaces({ country, city, slug }: { country: string; city: string; slug: string }) {
  if (!hasDatabase()) return <NoDatabase />;
  const list = await getEditorialList(country, city, slug);
  if (!list) return <p className="mt-8 text-muted">None of this list&apos;s places are open right now.</p>;
  return (
    <ol className="mt-6 space-y-3">
      {list.places.map((p, i) => (
        <li key={p.shortId} className="flex items-start gap-4 rounded-xl border border-line p-4">
          <span className="w-6 shrink-0 text-lg font-bold text-muted">{i + 1}</span>
          <div className="min-w-0 flex-1">
            <Link href={placeHref(p)} className="block truncate font-semibold text-ink hover:text-brand">
              {p.name}
            </Link>
            {p.suburb && <p className="truncate text-sm text-muted">{p.suburb}</p>}
            {p.note && <p className="mt-1 text-sm text-body">{p.note}</p>}
          </div>
          <ScoreBadge score={p.score} />
        </li>
      ))}
    </ol>
  );
}
