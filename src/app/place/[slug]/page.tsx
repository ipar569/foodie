import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import { OpenNow } from "@/components/OpenNow";
import { PlaceMap } from "@/components/PlaceMap";
import { getCountry } from "@/config/regions";
import { PUBLIC_HOLIDAY_NOTE, weekLines, type PlaceHours } from "@/lib/hours";
import { absoluteUrl, cityHref, cuisineHref, dishHref, parsePlaceParam, placeHref } from "@/lib/links";
import { distanceText, jsonLdText, placeJsonLd, priceText, safeWebsite, websiteText } from "@/lib/place";
import { hasDatabase } from "@/lib/queries/city";
import { getNearbyPlaces, getPlace, NEARBY_RADIUS, type PlaceDetail } from "@/lib/queries/place";

type Params = PageProps<"/place/[slug]">["params"];

async function findPlace(params: Params) {
  const { slug } = await params;
  const parsed = parsePlaceParam(slug);
  if (!parsed || !hasDatabase()) return { slug, place: null };
  return { slug, place: await getPlace(parsed.shortId) };
}

const locality = (p: PlaceDetail) => p.suburb?.name ?? p.city?.name;

export async function generateMetadata({ params }: PageProps<"/place/[slug]">): Promise<Metadata> {
  const { place } = await findPlace(params);
  if (!place) return {};
  const where = locality(place);
  const kinds = [...place.cuisines, ...place.venueTypes].map((c) => c.name.toLowerCase());
  return {
    title: `${place.name}${where ? `, ${where}` : ""}: hours, map & dishes | Foodie`,
    description:
      `${place.name}${kinds.length ? ` (${kinds.slice(0, 3).join(", ")})` : ""}${where ? ` in ${where}` : ""}. ` +
      "Opening hours, address, map and nearby places to eat.",
    alternates: { canonical: placeHref(place) },
  };
}

export default function PlacePage({ params }: PageProps<"/place/[slug]">) {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-12">
      <Suspense fallback={<PlaceSkeleton />}>
        <PlaceContent params={params} />
      </Suspense>
    </main>
  );
}

async function PlaceContent({ params }: { params: Params }) {
  // Read the URL first, even with no database: then this boundary, not just the metadata, is
  // the route's request-time part, which Cache Components requires to build the page.
  const { slug, place } = await findPlace(params);
  if (!hasDatabase()) {
    return (
      <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
        No database connected. Set <code>DATABASE_URL</code> and run <code>npm run db:seed</code> (see
        README).
      </p>
    );
  }

  if (!place) notFound();
  // One URL per place: an old or mistyped slug moves to the current one.
  const canonical = placeHref(place);
  if (`/place/${encodeURIComponent(slug)}` !== canonical) permanentRedirect(canonical);

  const country = getCountry(place.countryCode);
  const locale = country?.locale ?? "en";
  const city = place.city ? { country: place.countryCode, city: place.city.slug } : null;
  const website = safeWebsite(place.website);
  const price = priceText(place.priceLevel);
  const kinds = [...place.venueTypes, ...place.cuisines].map((c) => c.name);
  const jsonLd = placeJsonLd({
    name: place.name,
    url: absoluteUrl(canonical),
    venueTypes: place.venueTypes,
    cuisines: place.cuisines,
    address: place.address,
    suburb: place.suburb?.name ?? null,
    city: place.city?.name ?? null,
    countryCode: place.countryCode,
    lat: place.lat,
    lng: place.lng,
    phone: place.phone,
    website: place.website,
    priceLevel: place.priceLevel,
    week: place.hours?.week ?? null,
  });

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(jsonLd) }} />

      <article className="min-w-0">
        <nav aria-label="Breadcrumb" className="text-sm text-stone-500">
          <ol className="flex flex-wrap gap-1">
            {country && (
              <li>
                <Link href={`/${country.code}`} className="hover:text-orange-600">
                  {country.brand}
                </Link>
                <span aria-hidden> › </span>
              </li>
            )}
            {city && place.city && (
              <li>
                <Link href={cityHref(city)} className="hover:text-orange-600">
                  {place.city.name}
                </Link>
                {place.suburb && <span aria-hidden> › </span>}
              </li>
            )}
            {place.suburb && <li>{place.suburb.name}</li>}
          </ol>
        </nav>

        <h1 className="mt-2 text-3xl font-bold text-stone-900">{place.name}</h1>
        <p className="mt-1 text-stone-600">
          {[...kinds, price].filter(Boolean).join(" · ")}
          {place.suburb ? `${kinds.length || price ? " · " : ""}${place.suburb.name}` : ""}
        </p>

        {place.status !== "open" && (
          <p className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            {place.status === "closed" ? "This place has closed." : "This place is temporarily closed."}
          </p>
        )}

        <div className="mt-6 flex items-center gap-4 rounded-xl border border-stone-200 p-4">
          {place.score != null ? (
            <>
              <span className="text-3xl font-bold text-orange-600">{place.score.toFixed(2)}</span>
              <span className="text-sm text-stone-600">
                Foodie Score from {place.reviewCount.toLocaleString(locale)}{" "}
                {place.reviewCount === 1 ? "review" : "reviews"}
              </span>
            </>
          ) : (
            <span className="text-sm text-stone-600">
              Not rated yet. Foodie Scores appear once reviews come in.
            </span>
          )}
        </div>

        <section className="mt-8">
          <h2 className="text-lg font-semibold text-stone-900">Hours</h2>
          {place.hours ? (
            <Hours
              hours={place.hours}
              country={place.countryCode}
              city={place.city?.slug ?? ""}
              locale={locale}
            />
          ) : (
            <p className="mt-2 text-sm text-stone-500">No opening hours listed. Check with the venue.</p>
          )}
        </section>

        <section className="mt-8">
          <h2 className="text-lg font-semibold text-stone-900">Details</h2>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            {place.address && (
              <>
                <dt className="text-stone-500">Address</dt>
                <dd className="text-stone-900">{place.address}</dd>
              </>
            )}
            {place.phone && (
              <>
                <dt className="text-stone-500">Phone</dt>
                <dd>
                  <a
                    href={`tel:${place.phone.replace(/[^\d+]/g, "")}`}
                    className="text-orange-600 hover:underline"
                  >
                    {place.phone}
                  </a>
                </dd>
              </>
            )}
            {website && (
              <>
                <dt className="text-stone-500">Website</dt>
                <dd className="min-w-0 truncate">
                  <a href={website} rel="noopener nofollow" className="text-orange-600 hover:underline">
                    {websiteText(website)}
                  </a>
                </dd>
              </>
            )}
            <dt className="text-stone-500">Directions</dt>
            <dd>
              <a
                href={`https://www.openstreetmap.org/directions?to=${place.lat},${place.lng}`}
                rel="noopener"
                className="text-orange-600 hover:underline"
              >
                Get directions
              </a>
            </dd>
          </dl>
        </section>

        {(place.cuisines.length > 0 || place.dishes.length > 0) && city && (
          <section className="mt-8">
            <h2 className="text-lg font-semibold text-stone-900">Cuisine and dishes</h2>
            <ul className="mt-2 flex flex-wrap gap-2">
              {place.cuisines.map((c) => (
                <li key={`c-${c.slug}`}>
                  <Link
                    href={cuisineHref(city, c.slug)}
                    className="inline-block rounded-full border border-stone-200 px-3 py-1 text-sm text-stone-700 hover:border-orange-400"
                  >
                    {c.name}
                  </Link>
                </li>
              ))}
              {place.dishes.map((d) => (
                <li key={`d-${d.slug}`}>
                  <Link
                    href={dishHref(city, d.slug)}
                    className="inline-block rounded-full bg-stone-100 px-3 py-1 text-sm text-stone-700 hover:bg-orange-100"
                  >
                    {d.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <PlaceMap points={[{ id: place.shortId, name: place.name, lng: place.lng, lat: place.lat }]} />

        <p className="mt-10 text-xs text-stone-400">
          Place data ©{" "}
          <a href="https://www.openstreetmap.org/copyright" className="underline" rel="noopener">
            OpenStreetMap contributors
          </a>{" "}
          (ODbL).
        </p>
      </article>

      <aside>
        <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-stone-100" aria-hidden />}>
          <Nearby shortId={place.shortId} locale={locale} />
        </Suspense>
      </aside>
    </div>
  );
}

function Hours({
  hours,
  country,
  city,
  locale,
}: {
  hours: PlaceHours;
  country: string;
  city: string;
  locale: string;
}) {
  if (!hours.week) {
    return (
      <>
        <p className="mt-2 text-sm text-stone-900">{hours.raw}</p>
        <p className="mt-1 text-xs text-stone-500">Shown as listed. Check with the venue.</p>
      </>
    );
  }
  return (
    <>
      <p className="mt-2 text-sm">
        <OpenNow hours={hours} country={country} city={city} locale={locale} />
      </p>
      <table className="mt-2 text-sm">
        <tbody>
          {weekLines(hours.week, locale).map((l) => (
            <tr key={l.days}>
              <th scope="row" className="pr-6 text-left font-normal text-stone-500">
                {l.days}
              </th>
              <td className="text-stone-900">{l.times}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-stone-500">
        {PUBLIC_HOLIDAY_NOTE}.{hours.exceptions ? " Hours differ on some dates." : ""}
      </p>
    </>
  );
}

async function Nearby({ shortId, locale }: { shortId: string; locale: string }) {
  const nearby = await getNearbyPlaces(shortId);
  return (
    <section className="rounded-xl border border-stone-200 p-4">
      <h2 className="font-semibold text-stone-900">Nearby</h2>
      {nearby.length === 0 ? (
        <p className="mt-2 text-sm text-stone-500">No other places within {distanceText(NEARBY_RADIUS)}.</p>
      ) : (
        <ul className="mt-2 space-y-3">
          {nearby.map((n) => (
            <li key={n.shortId} className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0">
                <Link
                  href={placeHref(n)}
                  className="block truncate font-medium text-stone-900 hover:text-orange-600"
                >
                  {n.name}
                </Link>
                <span className="text-stone-500">
                  {[n.suburb, distanceText(n.distance)].filter(Boolean).join(" · ")}
                </span>
              </span>
              {n.score != null && (
                <span className="font-semibold text-orange-600">
                  {n.score.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PlaceSkeleton() {
  return (
    <div className="space-y-4" aria-hidden>
      <div className="h-4 w-40 animate-pulse rounded bg-stone-100" />
      <div className="h-9 w-2/3 animate-pulse rounded bg-stone-100" />
      <div className="h-20 animate-pulse rounded-xl bg-stone-100" />
      <div className="h-40 animate-pulse rounded-xl bg-stone-100" />
    </div>
  );
}
