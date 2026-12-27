"use client";

/**
 * The home page's city, shared by the search area (in the static shell, so it works at once) and
 * the city's chips and widgets (which stream in, because they read the URL). The search area is
 * never swapped out while the page loads, so text typed early isn't lost. `CitySync`, rendered
 * with the streamed part, tells it which city the URL names; the location chip sets it directly.
 */
import { createContext, use, useEffect, useState, type ReactNode } from "react";
import { SearchBox } from "@/components/SearchBox";
import type { HomeCity } from "@/lib/home";
import { LocationChip } from "./LocationChip";

const CityContext = createContext<{ city: HomeCity; setCity: (c: HomeCity) => void } | null>(null);

const same = (a: HomeCity, b: HomeCity) => a.country === b.country && a.city === b.city;

export function HomeCityProvider({ initial, children }: { initial: HomeCity; children: ReactNode }) {
  const [city, setCity] = useState(initial);
  return <CityContext value={{ city, setCity }}>{children}</CityContext>;
}

function useHomeCity() {
  const ctx = use(CityContext);
  if (!ctx) throw new Error("Wrap the home page in HomeCityProvider");
  return ctx;
}

/** The city the URL names, from the streamed part of the page. Renders nothing. */
export function CitySync({ city }: { city: HomeCity }) {
  const { city: current, setCity } = useHomeCity();
  useEffect(() => {
    if (!same(city, current)) setCity(city);
    // Only when the URL's city changes; the chip may set the context first.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city.country, city.city]);
  return null;
}

export function HomeSearchArea() {
  const { city, setCity } = useHomeCity();
  return (
    <div className="mt-8 space-y-3">
      <LocationChip city={city} onPick={setCity} />
      <SearchBox
        key={`${city.country}/${city.city}`}
        country={city.country}
        city={city.city}
        cityName={city.name}
        landmarkLabel={`Search ${city.name}`}
        className="w-full max-w-2xl"
      />
    </div>
  );
}
