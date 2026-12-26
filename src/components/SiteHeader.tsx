import Link from "next/link";
import { SearchBox } from "@/components/SearchBox";
import { defaultCity } from "@/config/regions";

/** Site-wide header: skip link, logo, the search box and a link to the cities. */
export function SiteHeader() {
  const { country, city } = defaultCity();
  return (
    <header className="border-b border-line bg-white">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-20 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
        <Link href="/" className="text-xl font-bold tracking-tight text-ink">
          Foodie<span className="text-brand">.</span>
        </Link>
        <SearchBox
          country={country.code}
          city={city.slug}
          cityName={city.name}
          className="order-last w-full sm:order-none sm:w-auto sm:max-w-xl sm:flex-1"
        />
        <nav aria-label="Main" className="ml-auto text-sm font-medium">
          <Link href={`/${country.code}`} className="text-body hover:text-brand">
            Cities
          </Link>
        </nav>
      </div>
    </header>
  );
}
