/**
 * Sitemap XML (sitemaps.org). `/sitemap.xml` is an index of chunk files under `/sitemaps/`:
 * `pages.xml` (home, countries, cities, new openings, editorial lists, suburbs, cuisines, dishes)
 * and `places-<n>.xml`. `/search` and `/near` are never listed.
 */
import { COUNTRIES } from "@/config/regions";
import type { EditorialList } from "@/lib/editorial";
import { absoluteUrl, cityHref, cuisineHref, dishHref, listHref, listsHref, suburbHref } from "@/lib/links";

/** Well under the protocol's 50,000 URLs and 50 MB per file. */
export const PLACES_PER_SITEMAP = 10_000;

export interface SitemapUrl {
  /** A path on this site. */
  path: string;
  /** W3C datetime, e.g. 2026-12-26T10:00:00Z. */
  lastModified?: string;
}

export type BrowseEntry = {
  country: string;
  city: string;
  kind: "suburb" | "cuisine" | "dish";
  slug: string;
};

const escapeXml = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

const entry = (tag: "url" | "sitemap", u: SitemapUrl) =>
  `<${tag}><loc>${escapeXml(absoluteUrl(u.path))}</loc>${
    u.lastModified ? `<lastmod>${escapeXml(u.lastModified)}</lastmod>` : ""
  }</${tag}>`;

const NS = 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';

export const urlsetXml = (urls: SitemapUrl[]) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset ${NS}>\n${urls.map((u) => entry("url", u)).join("\n")}\n</urlset>\n`;

export const sitemapIndexXml = (urls: SitemapUrl[]) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex ${NS}>\n${urls
    .map((u) => entry("sitemap", u))
    .join("\n")}\n</sitemapindex>\n`;

/** The chunk files the index lists, for this many places. */
export function sitemapFiles(placeCount: number): string[] {
  const chunks = Math.ceil(placeCount / PLACES_PER_SITEMAP);
  return ["pages.xml", ...Array.from({ length: chunks }, (_, i) => `places-${i + 1}.xml`)];
}

export type SitemapFile = { kind: "pages" } | { kind: "places"; chunk: number };

/** Read a chunk file's name; null if it isn't one. */
export function parseSitemapFile(name: string): SitemapFile | null {
  if (name === "pages.xml") return { kind: "pages" };
  const m = /^places-([1-9]\d{0,4})\.xml$/.exec(name);
  return m ? { kind: "places", chunk: Number(m[1]) } : null;
}

/** Home, every country and every live city: pages that exist without the database. */
export function staticPagePaths(): string[] {
  return [
    "/",
    ...COUNTRIES.flatMap((c) => [
      `/${c.code}`,
      ...c.cities.filter((x) => x.live).map((x) => cityHref({ country: c.code, city: x.slug })),
    ]),
  ];
}

/** Each live city's list page and the pages of its editorial lists (bundled, so no database needed). */
export function editorialPagePaths(lists: EditorialList[]): string[] {
  return COUNTRIES.flatMap((c) =>
    c.cities
      .filter((x) => x.live)
      .flatMap((x) => {
        const ref = { country: c.code, city: x.slug };
        const mine = lists.filter((l) => l.country === c.code && l.city === x.slug);
        return mine.length ? [listsHref(ref), ...mine.map((l) => listHref(ref, l.slug))] : [];
      }),
  );
}

export function browseEntryPath(e: BrowseEntry): string {
  const ref = { country: e.country, city: e.city };
  return e.kind === "suburb"
    ? suburbHref(ref, e.slug)
    : e.kind === "cuisine"
      ? cuisineHref(ref, e.slug)
      : dishHref(ref, e.slug);
}
