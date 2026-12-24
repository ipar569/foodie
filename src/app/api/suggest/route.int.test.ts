import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { GET } from "./route";

// Data: test/integration/fixture.ts
const get = (qs: string) => GET(new NextRequest(`http://localhost/api/suggest?${qs}`));

describe("GET /api/suggest", () => {
  it("returns grouped suggestions for a live city, cacheable", async () => {
    const res = await get("country=nz&city=auckland&q=ram");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toMatch(/^public, max-age=\d+/);
    expect(await res.json()).toEqual({
      dishes: [{ slug: "ramen", name: "Ramen" }],
      cuisines: [],
      suburbs: [],
      places: [{ shortId: "ramenya", slug: "ramenya", name: "Ramen Ya", suburb: "Ponsonby" }],
    });
  });

  it("matches without macrons", async () => {
    const res = await get("country=nz&city=auckland&q=mangere");
    expect((await res.json()).suburbs).toEqual([{ slug: "mangere", name: "Māngere" }]);
  });

  it("returns empty groups for one letter", async () => {
    const res = await get("country=nz&city=auckland&q=r");
    expect(await res.json()).toEqual({ dishes: [], cuisines: [], suburbs: [], places: [] });
  });

  it("needs a country and a city", async () => {
    const res = await get("q=ramen");
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "country and city are required" });
  });

  it("refuses a city that is not live", async () => {
    // Wellington has places in the fixture but is not live in src/config/regions.ts yet.
    expect((await get("country=nz&city=wellington&q=koura")).status).toBe(404);
    expect((await get("country=xx&city=auckland&q=ramen")).status).toBe(404);
  });
});
