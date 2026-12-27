import { describe, expect, it } from "vitest";
import { COUNTRIES } from "@/config/regions";
import { easterSunday, isPublicHoliday, MATARIKI, NZ_ANNIVERSARY, nzPublicHolidays } from "./holidays";

const sorted = (s: Set<string>) => [...s].sort();

describe("nzPublicHolidays", () => {
  // Employment NZ's published dates; weekend holidays list both the date and the Monday/Tuesday.
  it("matches the 2026 Auckland dates", () => {
    expect(sorted(nzPublicHolidays(2026, "auckland"))).toEqual([
      "2026-01-01",
      "2026-01-02",
      "2026-01-26", // Auckland Anniversary
      "2026-02-06",
      "2026-04-03",
      "2026-04-06",
      "2026-04-25",
      "2026-04-27",
      "2026-06-01",
      "2026-07-10", // Matariki
      "2026-10-26",
      "2026-12-25",
      "2026-12-26",
      "2026-12-28",
    ]);
  });

  it("matches the 2027 Auckland dates, including a Christmas weekend moving to Monday and Tuesday", () => {
    expect(sorted(nzPublicHolidays(2027, "auckland"))).toEqual([
      "2027-01-01",
      "2027-01-02",
      "2027-01-04",
      "2027-02-01", // Auckland Anniversary: the Friday 29th goes forward
      "2027-02-06",
      "2027-02-08",
      "2027-03-26",
      "2027-03-29",
      "2027-04-25",
      "2027-04-26",
      "2027-06-07",
      "2027-06-25",
      "2027-10-25",
      "2027-12-25",
      "2027-12-26",
      "2027-12-27",
      "2027-12-28",
    ]);
  });

  it("moves 1 January on a Sunday to Tuesday, as 2 January is the Monday", () => {
    const h = nzPublicHolidays(2034); // 1 January 2034 is a Sunday
    expect(h.has("2034-01-02")).toBe(true);
    expect(h.has("2034-01-03")).toBe(true);
    expect(h.has("2034-01-04")).toBe(false);
  });

  it("adds Wellington and Canterbury anniversary days (dates from Employment NZ)", () => {
    const anniversary = (year: number, city: string) =>
      [...nzPublicHolidays(year, city)].filter((d) => !nzPublicHolidays(year).has(d));
    expect(anniversary(2025, "wellington")).toEqual(["2025-01-20"]);
    expect(anniversary(2026, "wellington")).toEqual(["2026-01-19"]); // Thursday 22nd goes back
    expect(anniversary(2027, "wellington")).toEqual(["2027-01-25"]); // Friday 22nd goes forward
    expect(anniversary(2025, "christchurch")).toEqual(["2025-11-14"]);
    expect(anniversary(2026, "christchurch")).toEqual(["2026-11-13"]);
    expect(anniversary(2027, "christchurch")).toEqual(["2027-11-12"]);
  });

  it("has an anniversary day for every live New Zealand city", () => {
    const nz = COUNTRIES.find((c) => c.code === "nz")!;
    for (const city of nz.cities.filter((c) => c.live)) {
      expect(NZ_ANNIVERSARY[city.slug], `${city.slug} anniversary day`).toBeDefined();
    }
  });

  it("only adds an anniversary day for cities that have one configured", () => {
    expect(nzPublicHolidays(2026, "bulkton").has("2026-01-26")).toBe(false);
  });

  it("knows Easter", () => {
    expect(easterSunday(2025).toISOString().slice(0, 10)).toBe("2025-04-20");
    expect(easterSunday(2026).toISOString().slice(0, 10)).toBe("2026-04-05");
    expect(easterSunday(2038).toISOString().slice(0, 10)).toBe("2038-04-25");
  });

  it("has Matariki dates, all Fridays, for at least the next two years", () => {
    // Fails before the table runs out: extend MATARIKI from the Act's schedule.
    const year = new Date().getUTCFullYear();
    for (const y of [year, year + 1, year + 2]) expect(MATARIKI[y], `Matariki ${y}`).toBeDefined();
    for (const date of Object.values(MATARIKI)) expect(new Date(date).getUTCDay()).toBe(5);
  });
});

describe("isPublicHoliday", () => {
  it("checks a local date for a city", () => {
    expect(isPublicHoliday("nz", "auckland", "2026-12-25")).toBe(true);
    expect(isPublicHoliday("nz", "auckland", "2026-01-26")).toBe(true);
    expect(isPublicHoliday("nz", "auckland", "2026-12-24")).toBe(false);
  });

  it("knows no holidays for other countries yet", () => {
    expect(isPublicHoliday("au", "sydney", "2026-12-25")).toBe(false);
  });
});
