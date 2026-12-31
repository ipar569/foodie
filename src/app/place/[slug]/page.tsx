import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { OpenNow } from "@/components/OpenNow";
import { PlaceMap } from "@/components/PlaceMap";
import { RecordView } from "@/components/RecordView";
import { ShareButton } from "@/components/ShareButton";
import { getCountry } from "@/config/regions";
import { PUBLIC_HOLIDAY_NOTE, weekLines, type PlaceHours } from "@/lib/hours";
import {
  absoluteUrl,
  cityHref,
  cuisineHref,
  dishHref,
  parsePlaceParam,
  placeHref,
  suburbHref,
} from "@/lib/links";
import {
  distanceText,
  googleMapsHref,
  jsonLdText,
  placeJsonLd,
  priceText,
  safeWebsite,
  websiteText,
} from "@/lib/place";
import { hasDatabase } from "@/lib/queries/city";
import { getNearbyPlaces, getPlace, NEARBY_RADIUS, type PlaceDetail } from "@/lib/queries/place";
import { pageMetadata } from "@/lib/seo";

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
  return pageMetadata({
    title: `${place.name}${where ? `, ${where}` : ""}: hours, map & dishes | Foodie`,
    description:
      `${place.name}${kinds.length ? ` (${kinds.slice(0, 3).join(", ")})` : ""}${where ? ` in ${where}` : ""}. ` +
      "Opening hours, address, map and nearby places to eat.",
    path: placeHref(place),
    ownImage: true,
    // A closed place keeps its page for old links, but drops out of search results.
    noindex: place.status === "closed",
  });
}

export default function PlacePage({ params }: PageProps<"/place/[slug]">) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <Suspense fallback={<PlaceSkeleton />}>
        <PlaceContent params={params} />
      </Suspense>
    </div>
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
      <RecordView event={{ type: "view", place: place.shortId }} />

      <article className="min-w-0">
        <Breadcrumbs
          crumbs={[
            { name: "Foodie", path: "/" },
            ...(country ? [{ name: country.brand, path: `/${country.code}` }] : []),
            ...(city && place.city ? [{ name: place.city.name, path: cityHref(city) }] : []),
            ...(city && place.suburb
              ? [{ name: place.suburb.name, path: suburbHref(city, place.suburb.slug) }]
              : []),
            { name: place.name },
          ]}
          path={canonical}
        />

        <h1 className="mt-2 text-3xl font-bold text-ink">{place.name}</h1>
        <p className="mt-1 text-body">
          {[...kinds, price].filter(Boolean).join(" · ")}
          {place.suburb ? `${kinds.length || price ? " · " : ""}${place.suburb.name}` : ""}
        </p>
        <div className="mt-4">
          <ShareButton
            title={place.name}
            url={absoluteUrl(canonical)}
            event={{ type: "share", place: place.shortId }}
          />
        </div>

        {place.status !== "open" && (
          <p className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            {place.status === "closed" ? "This place has closed." : "This place is temporarily closed."}
          </p>
        )}

        <div className="mt-6 flex items-center gap-4 rounded-xl border border-line p-4">
          {place.score != null ? (
            <>
              <span className="text-3xl font-bold text-brand">{place.score.toFixed(2)}</span>
              <span className="text-sm text-body">
                Foodie Score from {place.reviewCount.toLocaleString(locale)}{" "}
                {place.reviewCount === 1 ? "review" : "reviews"}
              </span>
            </>
          ) : (
            <span className="text-sm text-body">
              Not rated yet. Foodie Scores appear once reviews come in.
            </span>
          )}
        </div>

        <section className="mt-8">
          <h2 className="text-lg font-semibold text-ink">Hours</h2>
          {place.hours ? (
            <Hours
              hours={place.hours}
              country={place.countryCode}
              city={place.city?.slug ?? ""}
              locale={locale}
            />
          ) : (
            <p className="mt-2 text-sm text-muted">No opening hours listed. Check with the venue.</p>
          )}
        </section>

        <section className="mt-8">
          <h2 className="text-lg font-semibold text-ink">Details</h2>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            {place.address && (
              <>
                <dt className="text-muted">Address</dt>
                <dd className="text-ink">{place.address}</dd>
              </>
            )}
            {place.phone && (
              <>
                <dt className="text-muted">Phone</dt>
                <dd>
                  <a
                    href={`tel:${place.phone.replace(/[^\d+]/g, "")}`}
                    className="text-brand hover:underline"
                  >
                    {place.phone}
                  </a>
                </dd>
              </>
            )}
            {website && (
              <>
                <dt className="text-muted">Website</dt>
                <dd className="min-w-0 truncate">
                  <a href={website} rel="noopener nofollow" className="text-brand hover:underline">
                    {websiteText(website)}
                  </a>
                </dd>
              </>
            )}
            <dt className="text-muted">Directions</dt>
            <dd>
              <a
                href={`https://www.openstreetmap.org/directions?to=${place.lat},${place.lng}`}
                rel="noopener"
                className="text-brand hover:underline"
              >
                Get directions
              </a>
            </dd>
            <dt className="text-muted">Map</dt>
            <dd>
              <a
                href={googleMapsHref({
                  name: place.name,
                  address: place.address,
                  suburb: place.suburb?.name ?? null,
                  city: place.city?.name ?? null,
                  country: country?.name ?? null,
                  lat: place.lat,
                  lng: place.lng,
                })}
                rel="noopener"
                className="text-brand hover:underline"
              >
                View on Google Maps
              </a>
            </dd>
          </dl>
        </section>

        {(place.cuisines.length > 0 || place.dishes.length > 0) && city && (
          <section className="mt-8">
            <h2 className="text-lg font-semibold text-ink">Cuisine and dishes</h2>
            <ul className="mt-2 flex flex-wrap gap-2">
              {place.cuisines.map((c) => (
                <li key={`c-${c.slug}`}>
                  <Link
                    href={cuisineHref(city, c.slug)}
                    className="inline-block rounded-full border border-line px-3 py-1 text-sm text-stone-700 hover:border-orange-400"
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
        <p className="mt-2 text-sm text-ink">{hours.raw}</p>
        <p className="mt-1 text-xs text-muted">Shown as listed. Check with the venue.</p>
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
              <th scope="row" className="pr-6 text-left font-normal text-muted">
                {l.days}
              </th>
              <td className="text-ink">{l.times}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-muted">
        {PUBLIC_HOLIDAY_NOTE}.{hours.exceptions ? " Hours differ on some dates." : ""}
      </p>
    </>
  );
}

async function Nearby({ shortId, locale }: { shortId: string; locale: string }) {
  const nearby = await getNearbyPlaces(shortId);
  return (
    <section className="rounded-xl border border-line p-4">
      <h2 className="font-semibold text-ink">Nearby</h2>
      {nearby.length === 0 ? (
        <p className="mt-2 text-sm text-muted">No other places within {distanceText(NEARBY_RADIUS)}.</p>
      ) : (
        <ul className="mt-2 space-y-3">
          {nearby.map((n) => (
            <li key={n.shortId} className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0">
                <Link href={placeHref(n)} className="block truncate font-medium text-ink hover:text-brand">
                  {n.name}
                </Link>
                <span className="text-muted">
                  {[n.suburb, distanceText(n.distance)].filter(Boolean).join(" · ")}
                </span>
              </span>
              {n.score != null && (
                <span className="font-semibold text-brand">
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
