import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { RESERVED_SUBURB_SLUGS } from "./osm/normalise";
import { CITY_SECTIONS, NOT_FOUND_PATH, RESERVED_TOP_LEVEL, routeDecision } from "./routing";

const decide = (url: string) => {
  const u = new URL(url, "http://x");
  return routeDecision(u.pathname, u.searchParams);
};

describe("routeDecision", () => {
  it("moves old filter URLs to their own pages with the page number", () => {
    expect(decide("/nz/auckland?cuisine=japanese")).toEqual({ redirect: "/nz/auckland/cuisine/japanese" });
    expect(decide("/nz/auckland?dish=ramen&page=3")).toEqual({ redirect: "/nz/auckland/dish/ramen?page=3" });
    expect(decide("/nz/auckland?dish=ramen&page=1")).toEqual({ redirect: "/nz/auckland/dish/ramen" });
    expect(decide("/nz/auckland?dish=ramen&page=abc")).toEqual({ redirect: "/nz/auckland/dish/ramen" });
    expect(decide("/nz/auckland?cuisine=japanese&dish=ramen")).toEqual({
      redirect: "/nz/auckland/dish/ramen",
    });
  });

  it("leaves the city page alone without a usable filter", () => {
    expect(decide("/nz/auckland")).toBeNull();
    expect(decide("/nz/auckland?page=1")).toBeNull();
    expect(decide("/nz/auckland?page=abc")).toBeNull();
    expect(decide("/nz/auckland?cuisine=Not%20A%20Slug")).toBeNull();
  });

  it("renders city pages after the first from their own route, so the first can be prerendered", () => {
    expect(decide("/nz/auckland?page=2")).toEqual({ rewrite: "/nz/auckland/page/2" });
    expect(decide("/nz/auckland?page=02")).toEqual({ rewrite: "/nz/auckland/page/2" });
    // Page 3 on: a route with a per-city shell that reads the page number at request time.
    expect(decide("/nz/auckland?page=3")).toEqual({ rewrite: "/nz/auckland/page/later?page=3" });
    expect(decide("/nz/wellington?page=190")).toEqual({ rewrite: "/nz/wellington/page/later?page=190" });
    expect(decide("/nz/auckland?cuisine=Not%20A%20Slug&page=3")).toEqual({
      rewrite: "/nz/auckland/page/later?page=3",
    });
    // The proxy runs again on the rewritten path (OpenNext), so it must render.
    expect(decide("/nz/auckland/page/2")).toBeNull();
    expect(decide("/nz/auckland/page/later?page=3")).toBeNull();
    expect(decide("/nz/auckland/page/1")).toEqual({ notFound: true });
    expect(decide("/nz/auckland/page/3")).toEqual({ notFound: true });
    expect(decide("/nz/auckland/page/abc")).toEqual({ notFound: true });
    expect(decide("/nz/auckland/page/2/extra")).toEqual({ notFound: true });
    expect(decide("/nz/auckland/page/later")).toEqual({ notFound: true });
    expect(decide("/nz/auckland/page/later?page=2")).toEqual({ notFound: true });
    expect(decide("/nz/auckland/page/later?page=abc")).toEqual({ notFound: true });
  });

  it("renders the home page for a city from its own route, so each city's home can be prerendered", () => {
    expect(decide("/?country=nz&city=wellington")).toEqual({ rewrite: "/home/nz/wellington" });
    expect(decide("/?country=NZ&city=Christchurch")).toEqual({ rewrite: "/home/nz/christchurch" });
    // Unknown or not live: the default city, as homeCity decides.
    expect(decide("/?country=nz&city=atlantis")).toEqual({ rewrite: "/home/nz/auckland" });
    // Without a city the home page renders as it is.
    expect(decide("/?utm_source=x")).toBeNull();
    // The proxy runs again on the rewritten path (OpenNext), so it must render.
    expect(decide("/home/nz/wellington")).toBeNull();
    expect(decide("/home/nz/hamilton")).toEqual({ notFound: true });
    expect(decide("/home/NZ/wellington")).toEqual({ notFound: true });
    expect(decide("/home/nz")).toEqual({ notFound: true });
    expect(decide("/home")).toEqual({ notFound: true });
  });

  it("renders known pages", () => {
    expect(decide("/")).toBeNull();
    expect(decide("/nz")).toBeNull();
    expect(decide("/nz/auckland/ponsonby")).toBeNull();
    expect(decide("/nz/auckland/cuisine/japanese")).toBeNull();
    expect(decide("/nz/auckland/dish/ramen?page=2")).toBeNull();
    expect(decide("/nz/auckland/new")).toBeNull();
    expect(decide("/nz/auckland/lists")).toBeNull();
    expect(decide("/nz/auckland/lists/auckland-ramen")).toBeNull();
  });

  it("sends editorial lists that don't exist for the city to a real 404", () => {
    expect(decide("/nz/auckland/lists/no-such-list")).toEqual({ notFound: true });
    expect(decide("/nz/auckland/lists/Not%20A%20Slug")).toEqual({ notFound: true });
    expect(decide("/nz/wellington/lists/auckland-ramen")).toEqual({ notFound: true });
    expect(decide("/nz/auckland/lists/auckland-ramen/extra")).toEqual({ notFound: true });
  });

  it("keeps every word used at a suburb's depth out of suburb slugs", () => {
    for (const w of [...CITY_SECTIONS, "cuisine", "dish"]) expect(RESERVED_SUBURB_SLUGS).toContain(w);
  });

  it("sends unknown countries, cities not live yet and unknown paths to a real 404", () => {
    expect(decide("/no-such-page")).toEqual({ notFound: true });
    expect(decide("/xx/auckland")).toEqual({ notFound: true });
    expect(decide("/nz/nowhere")).toEqual({ notFound: true });
    expect(decide("/nz/hamilton")).toEqual({ notFound: true });
    expect(decide("/nz/hamilton/frankton")).toEqual({ notFound: true });
    expect(decide("/nz/auckland/cuisine")).toEqual({ notFound: true });
    expect(decide("/nz/auckland/dish")).toEqual({ notFound: true });
    expect(decide("/nz/auckland/ponsonby/extra")).toEqual({ notFound: true });
    expect(decide("/nz/auckland/dish/ramen/extra")).toEqual({ notFound: true });
  });

  it("never touches routes and files outside the country pages", () => {
    for (const path of [
      "/place/ramenya-ramenya",
      "/api/suggest",
      "/search?q=x",
      "/near",
      "/api/nearby",
      "/sitemap.xml",
      "/robots.txt",
    ]) {
      expect(decide(path)).toBeNull();
    }
    expect(decide("/opengraph-image")).toBeNull();
    expect(decide("/sitemaps/places-1.xml")).toBeNull();
  });
});

/** The path a file or folder at the top of src/app is served at, or null if it isn't served. */
function servedName(name: string, isDir: boolean): string | null {
  if (isDir) return /^[[(_@]/.test(name) ? null : name;
  const base = name.replace(/\.[^.]+$/, "");
  const metadataFiles: Record<string, string> = {
    robots: "robots.txt",
    sitemap: "sitemap.xml",
    manifest: "manifest.webmanifest",
    favicon: "favicon.ico",
    "opengraph-image": "opengraph-image",
    "twitter-image": "twitter-image",
    icon: "icon",
    "apple-icon": "apple-icon",
  };
  return metadataFiles[base] ?? null;
}

describe("RESERVED_TOP_LEVEL", () => {
  it("covers every route and metadata file at the top of src/app", () => {
    const app = join(__dirname, "..", "app");
    const top = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        // A route group's folders sit at the top level too.
        e.isDirectory() && /^\(.+\)$/.test(e.name)
          ? top(join(dir, e.name))
          : (servedName(e.name, e.isDirectory()) ?? []),
      );
    const served = top(app);
    expect(served).toContain("place");
    expect(served.filter((n) => !RESERVED_TOP_LEVEL.has(n))).toEqual([]);
  });
});

describe("NOT_FOUND_PATH", () => {
  it("is deeper than any route, so nothing matches it", () => {
    const depths: number[] = [];
    const walk = (dir: string, depth: number) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        if (e.isDirectory()) {
          // A catch-all matches any depth; route groups and private folders add no URL segment.
          expect(e.name).not.toMatch(/^\[\[?\.\.\./);
          walk(join(dir, e.name), /^[(_@]/.test(e.name) ? depth : depth + 1);
        } else if (/^(page|route|opengraph-image|twitter-image)\./.test(e.name)) {
          depths.push(depth + (/^(opengraph|twitter)-image/.test(e.name) ? 1 : 0));
        }
      }
    };
    walk(join(__dirname, "..", "app"), 0);
    expect(Math.max(...depths)).toBeLessThan(NOT_FOUND_PATH.split("/").filter(Boolean).length);
  });
});
