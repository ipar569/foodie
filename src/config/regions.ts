/**
 * Static launch config for supported countries/cities.
 * The DB (country/region/city/area tables) becomes the source of truth once seeded;
 * this keeps routing and SEO pages working before then.
 */
export interface CityConfig {
  slug: string;
  name: string;
  live: boolean;
}

export interface CountryConfig {
  code: string;
  name: string;
  brand: string;
  locale: string;
  currency: string;
  timezone: string;
  cities: CityConfig[];
}

export const COUNTRIES: CountryConfig[] = [
  {
    code: "nz",
    name: "New Zealand",
    brand: "Foodie NZ",
    locale: "en-NZ",
    currency: "NZD",
    timezone: "Pacific/Auckland",
    cities: [
      { slug: "auckland", name: "Auckland", live: true },
      { slug: "wellington", name: "Wellington", live: false },
      { slug: "christchurch", name: "Christchurch", live: false },
      { slug: "hamilton", name: "Hamilton", live: false },
      { slug: "tauranga", name: "Tauranga", live: false },
      { slug: "dunedin", name: "Dunedin", live: false },
      { slug: "queenstown", name: "Queenstown", live: false },
    ],
  },
];

export const getCountry = (code: string) => COUNTRIES.find((c) => c.code === code.toLowerCase());

export const getCity = (countryCode: string, citySlug: string) =>
  getCountry(countryCode)?.cities.find((c) => c.slug === citySlug.toLowerCase());
