import Link from "next/link";
import { COUNTRIES } from "@/config/regions";

/** Site-wide footer: browse links and the data attribution every page needs (ODbL). */
export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-line bg-stone-50">
      <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-8 text-sm text-body sm:grid-cols-[1fr_auto] sm:px-6">
        <div>
          <p className="font-semibold text-ink">Foodie</p>
          <p className="mt-1">Find the best food, dish by dish.</p>
        </div>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            <li>
              <Link href="/" className="hover:text-brand">
                Home
              </Link>
            </li>
            {COUNTRIES.flatMap((c) => [
              <li key={c.code}>
                <Link href={`/${c.code}`} className="hover:text-brand">
                  {c.brand}
                </Link>
              </li>,
              ...c.cities
                .filter((city) => city.live)
                .map((city) => (
                  <li key={`${c.code}/${city.slug}`}>
                    <Link href={`/${c.code}/${city.slug}`} className="hover:text-brand">
                      {city.name}
                    </Link>
                  </li>
                )),
            ])}
          </ul>
        </nav>
        <p className="text-xs text-muted sm:col-span-2">
          Place and map data ©{" "}
          <a
            href="https://www.openstreetmap.org/copyright"
            className="underline hover:text-brand"
            rel="noopener"
          >
            OpenStreetMap contributors
          </a>
          , available under the Open Database Licence. Some places from{" "}
          <a
            href="https://docs.foursquare.com/data-products/docs/access-fsq-os-places"
            className="underline hover:text-brand"
            rel="noopener"
          >
            Foursquare OS Places
          </a>
          , under the Apache License 2.0.
        </p>
      </div>
    </footer>
  );
}
