import { describe, expect, it } from "vitest";
import { COUNTRIES, defaultCity } from "./regions";

describe("defaultCity", () => {
  it("is the first live city of the first country with one", () => {
    const { country, city } = defaultCity();
    expect(city.live).toBe(true);
    expect(country.cities).toContain(city);
    const firstLive = COUNTRIES.flatMap((c) => c.cities).find((c) => c.live);
    expect(city).toBe(firstLive);
  });
});
