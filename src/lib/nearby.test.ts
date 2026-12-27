import { describe, expect, it } from "vitest";
import { formatDistance, NEAR_MAX, NEAR_WIDGET_SIZE, parseNearbyRequest } from "./nearby";

describe("parseNearbyRequest", () => {
  it("rounds the position to about 100 m and defaults the limit to the widget's size", () => {
    expect(parseNearbyRequest({ lat: -36.848461, lon: 174.763336 })).toEqual({
      ok: true,
      lat: -36.848,
      lon: 174.763,
      limit: NEAR_WIDGET_SIZE,
    });
    expect(parseNearbyRequest({ lat: -0.0001, lon: 0.0001, limit: NEAR_MAX })).toEqual({
      ok: true,
      lat: 0,
      lon: 0,
      limit: NEAR_MAX,
    });
    // Not -0, which would cache apart from 0.
    const r = parseNearbyRequest({ lat: -0.0001, lon: 1 });
    expect(r.ok && Object.is(r.lat, 0)).toBe(true);
  });

  it("refuses anything but finite numbers in range", () => {
    for (const body of [
      null,
      "x",
      {},
      { lat: "-36.8", lon: 174.7 },
      { lat: Number.NaN, lon: 174.7 },
      { lat: -91, lon: 174.7 },
      { lat: -36.8, lon: 181 },
    ]) {
      expect(parseNearbyRequest(body).ok).toBe(false);
    }
  });

  it("refuses a limit that isn't a whole number from 1 to the most", () => {
    for (const limit of [0, -1, 2.5, NEAR_MAX + 1, "5"]) {
      expect(parseNearbyRequest({ lat: -36.8, lon: 174.7, limit }).ok).toBe(false);
    }
  });
});

describe("formatDistance", () => {
  it("shows metres to the nearest 10 under a kilometre, else kilometres", () => {
    expect(formatDistance(0)).toBe("10 m");
    expect(formatDistance(347)).toBe("350 m");
    expect(formatDistance(994)).toBe("990 m");
    expect(formatDistance(999)).toBe("1 km");
    expect(formatDistance(1000)).toBe("1 km");
    expect(formatDistance(1260)).toBe("1.3 km");
  });
});
