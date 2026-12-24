import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/db";
import { places } from "@/db/schema";
import { placeHoursStatus, readPlaceHours } from "./index";

// Data: test/integration/fixture.ts ("Corner Cafe", Mo-Fr 07:00-15:00).
describe("place.hours", () => {
  it("round-trips through jsonb and answers open now in Auckland time", async () => {
    const [row] = await db()
      .select({ hours: places.hours })
      .from(places)
      .where(eq(places.shortId, "cornercf"));
    const hours = readPlaceHours(row.hours);
    expect(hours).toMatchObject({
      source: "osm",
      licence: "ODbL-1.0",
      raw: "Mo-Fr 07:00-15:00",
    });

    // 2026-03-03 21:00 UTC is 10:00 Wednesday in Auckland; 2026-03-07 is a Saturday.
    expect(placeHoursStatus(hours, new Date("2026-03-03T21:00:00Z"), "nz", "auckland")).toEqual({
      state: "open",
      closesAt: 15 * 60,
    });
    expect(placeHoursStatus(hours, new Date("2026-03-06T21:00:00Z"), "nz", "auckland")?.state).toBe("closed");
  });
});
