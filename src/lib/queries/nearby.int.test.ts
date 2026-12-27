import { describe, expect, it } from "vitest";
import { listPlacesNear } from "./nearby";

// Data: test/integration/fixture.ts. Most Auckland places sit on one point; Pizza Place is about
// 900 m east, Aardvark Eats about 12 km east, Closed Sushi is closed.
describe("listPlacesNear", () => {
  it("lists open places within the radius, best score first, then nearest", async () => {
    const rows = await listPlacesNear(-36.85, 174.76, 30);
    expect(rows.map((r) => r.shortId)).toEqual(["ramenya", "pizzapl", "cornercf"]);
    expect(rows[0]).toEqual({
      shortId: "ramenya",
      slug: "ramenya",
      name: "Ramen Ya",
      suburb: "Ponsonby",
      score: 4.5,
      distance: 0,
    });
    expect(rows[1].distance).toBeGreaterThan(850);
    expect(rows[1].distance).toBeLessThan(950);
  });

  it("keeps to the limit, and finds nothing far from every place", async () => {
    expect((await listPlacesNear(-36.85, 174.76, 1)).map((r) => r.shortId)).toEqual(["ramenya"]);
    expect(await listPlacesNear(-45.87, 170.5, 30)).toEqual([]);
  });

  it("finds places from the edge of the radius, whichever city they are in", async () => {
    // About 2.2 km north of Wellington's fixture places.
    const rows = await listPlacesNear(-41.27, 174.78, 30);
    expect(rows.map((r) => r.shortId).sort()).toEqual(["kourakit", "wgtnrmn"]);
  });
});
