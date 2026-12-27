import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  PLACES_PER_SITEMAP,
  browseEntryPath,
  editorialPagePaths,
  parseSitemapFile,
  sitemapFiles,
  sitemapIndexXml,
  staticPagePaths,
  urlsetXml,
} from "./sitemap";

beforeEach(() => vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://foodie.example"));
afterEach(() => vi.unstubAllEnvs());

describe("urlsetXml and sitemapIndexXml", () => {
  it("writes absolute, escaped URLs with optional lastmod", () => {
    expect(urlsetXml([{ path: "/" }, { path: "/place/a&b-x1", lastModified: "2026-12-01T00:00:00Z" }])).toBe(
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
        "<url><loc>https://foodie.example/</loc></url>\n" +
        "<url><loc>https://foodie.example/place/a&amp;b-x1</loc><lastmod>2026-12-01T00:00:00Z</lastmod></url>\n" +
        "</urlset>\n",
    );
    expect(sitemapIndexXml([{ path: "/sitemaps/pages.xml" }])).toContain(
      '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<sitemap><loc>https://foodie.example/sitemaps/pages.xml</loc></sitemap>\n</sitemapindex>',
    );
  });
});

describe("sitemapFiles and parseSitemapFile", () => {
  it("adds a places file per chunk of places", () => {
    expect(sitemapFiles(0)).toEqual(["pages.xml"]);
    expect(sitemapFiles(1)).toEqual(["pages.xml", "places-1.xml"]);
    expect(sitemapFiles(PLACES_PER_SITEMAP)).toEqual(["pages.xml", "places-1.xml"]);
    expect(sitemapFiles(PLACES_PER_SITEMAP + 1)).toEqual(["pages.xml", "places-1.xml", "places-2.xml"]);
  });

  it("reads only the names it writes", () => {
    expect(parseSitemapFile("pages.xml")).toEqual({ kind: "pages" });
    expect(parseSitemapFile("places-12.xml")).toEqual({ kind: "places", chunk: 12 });
    for (const bad of ["places-0.xml", "places-01.xml", "places-1", "search.xml", "../pages.xml"]) {
      expect(parseSitemapFile(bad)).toBeNull();
    }
  });
});

describe("page paths", () => {
  it("lists home, countries and live cities, never search", () => {
    const paths = staticPagePaths();
    expect(paths).toEqual(
      expect.arrayContaining(["/", "/nz", "/nz/auckland", "/nz/wellington", "/nz/christchurch"]),
    );
    expect(paths).not.toContain("/nz/hamilton");
    expect(paths.some((p) => p.startsWith("/search"))).toBe(false);
  });

  it("lists each live city's editorial list pages, and none for other cities", () => {
    const list = (slug: string, city: string) => ({
      slug,
      title: "T",
      country: "nz",
      city,
      blurb: "B",
      places: [],
    });
    expect(
      editorialPagePaths([list("ramen", "auckland"), list("cafes", "auckland"), list("x", "hamilton")]),
    ).toEqual(["/nz/auckland/lists", "/nz/auckland/lists/ramen", "/nz/auckland/lists/cafes"]);
    expect(editorialPagePaths([])).toEqual([]);
  });

  it("maps suburbs, cuisines and dishes to their pages", () => {
    expect(browseEntryPath({ country: "nz", city: "auckland", kind: "suburb", slug: "ponsonby" })).toBe(
      "/nz/auckland/ponsonby",
    );
    expect(browseEntryPath({ country: "nz", city: "auckland", kind: "cuisine", slug: "japanese" })).toBe(
      "/nz/auckland/cuisine/japanese",
    );
    expect(browseEntryPath({ country: "nz", city: "auckland", kind: "dish", slug: "ramen" })).toBe(
      "/nz/auckland/dish/ramen",
    );
  });
});
