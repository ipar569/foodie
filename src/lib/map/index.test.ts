import { describe, expect, it } from "vitest";
import { boundsOf, toPoints } from ".";

describe("toPoints", () => {
  it("keeps places with valid coordinates", () => {
    const rows = [
      { shortId: "a", name: "A", lng: 174.76, lat: -36.85 },
      { shortId: "b", name: "B", lng: null, lat: -36.8 },
      { shortId: "c", name: "C", lng: 200, lat: 0 },
      { shortId: "d", name: "D", lng: Number.NaN, lat: 0 },
    ];
    expect(toPoints(rows)).toEqual([{ id: "a", name: "A", lng: 174.76, lat: -36.85 }]);
  });
});

describe("boundsOf", () => {
  it("returns null with no points", () => {
    expect(boundsOf([])).toBeNull();
  });

  it("spans all points", () => {
    const pts = [
      { id: "a", name: "A", lng: 174.7, lat: -36.9 },
      { id: "b", name: "B", lng: 174.8, lat: -36.8 },
    ];
    expect(boundsOf(pts)).toEqual([
      [174.7, -36.9],
      [174.8, -36.8],
    ]);
  });
});
