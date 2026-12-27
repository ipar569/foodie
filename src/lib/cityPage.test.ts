import { describe, expect, it } from "vitest";
import { formatDay, liveCity, liveCityParams } from "./cityPage";

describe("liveCity", () => {
  it("finds a live city, and nothing for unknown or not-live ones", () => {
    expect(liveCity("nz", "auckland")?.ref).toEqual({ country: "nz", city: "auckland" });
    expect(liveCity("nz", "hamilton")).toBeNull();
    expect(liveCity("xx", "auckland")).toBeNull();
  });

  it("lists every live city as params", () => {
    expect(liveCityParams()).toContainEqual({ country: "nz", city: "wellington" });
    expect(liveCityParams()).not.toContainEqual({ country: "nz", city: "hamilton" });
  });
});

describe("formatDay", () => {
  it("formats a calendar day in the locale, whatever the server's time zone", () => {
    expect(formatDay("2026-12-03", "en-NZ")).toBe("3 Dec 2026");
    expect(formatDay("not a date", "en-NZ")).toBe("not a date");
  });
});
