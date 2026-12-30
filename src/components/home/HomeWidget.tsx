/**
 * The home page's widgets (M1-12, M1-13), one per id in src/config/home.ts. Each reads its own
 * cached query (an hour, per city) and streams in behind its own Suspense boundary, so the search
 * box above works first. A widget with nothing to show renders nothing. Each has a full page
 * behind "See all".
 */
import { cacheLife } from "next/cache";
import type { WidgetId } from "@/config/home";
import { getCountry } from "@/config/regions";
import { NearYou } from "@/components/NearYou";
import { ROTATING_DISHES, rotatingPick, type HomeCity } from "@/lib/home";
import { localTime } from "@/lib/hours";
import { cityHref, dishHref, listHref, newOpeningsHref } from "@/lib/links";
import { NEAR_WIDGET_SIZE } from "@/lib/nearby";
import { getCityOverview, listCityPlaces } from "@/lib/queries/city";
import { getEditorialLists } from "@/lib/queries/editorial";
import { listNewOpenings } from "@/lib/queries/openings";
import { PlaceList, ScoreBadge, Widget } from "./WidgetFrame";

/** How many places a widget shows. */
export const WIDGET_SIZE = 5;

export function HomeWidget({ id, city }: { id: WidgetId; city: HomeCity }) {
  switch (id) {
    case "top-places":
      return <TopPlaces city={city} />;
    case "best-of-dish":
      return <BestOfDish city={city} />;
    case "near-you":
      return <NearYou limit={NEAR_WIDGET_SIZE} variant="widget" />;
    case "new-openings":
      return <NewOpenings city={city} />;
    case "editorial-lists":
      return <EditorialLists city={city} />;
  }
}

export function WidgetSkeleton() {
  return <div className="h-48 animate-pulse rounded-2xl bg-stone-100" aria-hidden />;
}

async function TopPlaces({ city }: { city: HomeCity }) {
  const { rows } = await listCityPlaces(city.country, city.city, {});
  if (rows.length === 0) return null;
  return (
    <Widget title={`Top places in ${city.name}`} more={{ href: cityHref(city), label: "See all" }}>
      <PlaceList rows={rows.slice(0, WIDGET_SIZE)} aside={(r) => <ScoreBadge score={r.score} />} />
    </Widget>
  );
}

/**
 * One of the city's most common dishes, a different one each local day. Cached for an hour, so the
 * home page can be prerendered whole (a cache hit is far cheaper on the Worker than rendering per
 * request, docs/adr/0003-hosting.md); the new day's dish shows within about an hour of midnight.
 */
async function dishOfTheDay(countryCode: string, citySlug: string) {
  "use cache";
  cacheLife("hours");
  const country = getCountry(countryCode);
  if (!country) return null;
  const { date } = localTime(new Date(), country.timezone);
  const { dishes } = await getCityOverview(countryCode, citySlug);
  return rotatingPick(dishes.slice(0, ROTATING_DISHES), date);
}

async function BestOfDish({ city }: { city: HomeCity }) {
  const dish = await dishOfTheDay(city.country, city.city);
  if (!dish) return null;
  const { rows } = await listCityPlaces(city.country, city.city, { dish: dish.slug });
  if (rows.length === 0) return null;
  return (
    <Widget
      title={`Best ${dish.name} in ${city.name}`}
      more={{ href: dishHref(city, dish.slug), label: "See all" }}
    >
      <PlaceList rows={rows.slice(0, WIDGET_SIZE)} aside={(r) => <ScoreBadge score={r.score} />} />
    </Widget>
  );
}

async function NewOpenings({ city }: { city: HomeCity }) {
  const rows = await listNewOpenings(city.country, city.city, WIDGET_SIZE);
  if (rows.length === 0) return null;
  return (
    <Widget title={`New in ${city.name}`} more={{ href: newOpeningsHref(city), label: "See all" }}>
      <PlaceList rows={rows} />
    </Widget>
  );
}

async function EditorialLists({ city }: { city: HomeCity }) {
  const lists = await getEditorialLists(city.country, city.city);
  if (lists.length === 0) return null;
  return (
    <>
      {lists.map((l) => (
        <Widget key={l.slug} title={l.title} more={{ href: listHref(city, l.slug), label: "See all" }}>
          <p className="mt-1 text-sm text-body">{l.blurb}</p>
          <PlaceList rows={l.places.slice(0, WIDGET_SIZE)} />
        </Widget>
      ))}
    </>
  );
}
