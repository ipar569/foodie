import { describe, expect, it } from "vitest";
import { countSitemapPlaces, listBrowseEntries, listSitemapPlaces } from "./sitemap";

// Data: test/integration/fixture.ts (plus the bulk test city, which isn't live).
// Auckland and Wellington are both live.
describe("listBrowseEntries", () => {
  it("lists suburbs, cuisines and dishes with open places in live cities only", async () => {
    expect(await listBrowseEntries()).toEqual([
      { country: "nz", city: "auckland", kind: "cuisine", slug: "italian" },
      { country: "nz", city: "auckland", kind: "cuisine", slug: "japanese" },
      { country: "nz", city: "auckland", kind: "dish", slug: "pizza" },
      { country: "nz", city: "auckland", kind: "dish", slug: "ramen" },
      // Māngere has no places; the cafe venue type isn't a cuisine.
      { country: "nz", city: "auckland", kind: "suburb", slug: "mt-eden" },
      { country: "nz", city: "auckland", kind: "suburb", slug: "ponsonby" },
      // Wellington Ramen; the fixture gives Wellington no suburbs.
      { country: "nz", city: "wellington", kind: "cuisine", slug: "japanese" },
      { country: "nz", city: "wellington", kind: "dish", slug: "ramen" },
    ]);
  });
});

describe("listSitemapPlaces", () => {
  it("lists every place but closed ones, with a last-modified time", async () => {
    const count = await countSitemapPlaces();
    const places = await listSitemapPlaces(1);
    expect(places).toHaveLength(Math.min(count, 10_000));
    const paths = places.map((p) => p.path);
    expect(paths).toContain("/place/ramenya-ramenya");
    expect(paths).toContain("/place/wgtnrmn-wgtnrmn");
    expect(paths).not.toContain("/place/closedsu-closedsu");
    expect(places[0].lastModified).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
  });

  it("returns nothing past the last chunk", async () => {
    expect(await listSitemapPlaces(999)).toEqual([]);
  });
});
