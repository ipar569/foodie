import { describe, expect, it } from "vitest";
import { placeHoursStatus, readPlaceHours, toPlaceHours } from "./index";

describe("toPlaceHours and readPlaceHours", () => {
  it("stores the source, licence, raw value and parsed week", () => {
    const hours = toPlaceHours("Mo-Su,PH 09:00-17:00", "osm", "ODbL-1.0");
    expect(hours).toMatchObject({
      source: "osm",
      licence: "ODbL-1.0",
      raw: "Mo-Su,PH 09:00-17:00",
      publicHolidays: true,
    });
    expect(hours.week).toHaveLength(7);
    expect(readPlaceHours(JSON.parse(JSON.stringify(hours)))).toEqual(hours);
  });

  it("keeps the raw value when it can't be parsed", () => {
    expect(toPlaceHours("sunrise-sunset", "osm", "ODbL-1.0")).toMatchObject({
      raw: "sunrise-sunset",
      week: null,
    });
  });

  it("parses rows seeded before hours were parsed", () => {
    expect(readPlaceHours({ source: "osm", raw: "Mo-Fr 07:00-15:00" })).toMatchObject({
      licence: "ODbL-1.0",
      week: expect.any(Array),
    });
  });

  it("returns null for missing or malformed values", () => {
    expect(readPlaceHours(null)).toBeNull();
    expect(readPlaceHours({ mo: "07:00-15:00" })).toBeNull();
    expect(readPlaceHours({ source: "osm", raw: "Mo-Fr 07:00-15:00", week: "nope" })?.week).toBeNull();
  });
});

describe("placeHoursStatus", () => {
  const hours = toPlaceHours("Mo-Su 09:00-17:00", "osm", "ODbL-1.0");

  it("uses the city's time zone", () => {
    // 2026-03-03 21:00 UTC is 10:00 Wednesday 4 March in Auckland.
    expect(placeHoursStatus(hours, new Date("2026-03-03T21:00:00Z"), "nz", "auckland")).toEqual({
      state: "open",
      closesAt: 17 * 60,
    });
  });

  it("uses the city's public holidays", () => {
    // 2026-01-25 21:00 UTC is 10:00 on Auckland Anniversary Day, Monday 26 January.
    expect(placeHoursStatus(hours, new Date("2026-01-25T21:00:00Z"), "nz", "auckland")).toEqual({
      state: "unknown",
      reason: "public-holiday",
    });
  });

  it("is null without parsed hours or a known country", () => {
    expect(placeHoursStatus(null, new Date(), "nz", "auckland")).toBeNull();
    expect(
      placeHoursStatus(toPlaceHours("sunrise-sunset", "osm", null), new Date(), "nz", "auckland"),
    ).toBeNull();
    expect(placeHoursStatus(hours, new Date(), "xx", "nowhere")).toBeNull();
  });
});
