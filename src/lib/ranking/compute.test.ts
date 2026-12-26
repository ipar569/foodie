import { describe, expect, it } from "vitest";
import { computeDishScores, computePlaceScores, type ReviewInput } from "./compute";
import { foodieScore } from "./score";

const regular = { reviewCount: 50, accountAgeDays: 400, ratingStdDev: 1.0 };
const review = (placeId: string, rating: number, extra: Partial<ReviewInput> = {}): ReviewInput => ({
  placeId,
  rating,
  ageDays: 30,
  reviewer: regular,
  ...extra,
});

describe("computePlaceScores", () => {
  it("scores each place's reviews with foodieScore", () => {
    const a = [review("a", 5), review("a", 4), review("a", 5), review("a", 4)];
    const b = [review("b", 2)];
    const rows = computePlaceScores([...a, ...b], new Map());
    const want = (rs: ReviewInput[]) => {
      const s = foodieScore(rs);
      return { score: s.score, weightTotal: s.weightTotal, reviewCount: s.reviewCount, editorialRank: null };
    };
    expect(rows).toEqual([
      { placeId: "a", ...want(a) },
      { placeId: "b", ...want(b) },
    ]);
  });

  it("adds a row for an editorial pick without reviews, with no score", () => {
    const rows = computePlaceScores(
      [review("a", 4)],
      new Map([
        ["a", 2],
        ["c", 1],
      ]),
    );
    expect(rows.map((r) => [r.placeId, r.editorialRank])).toEqual([
      ["a", 2],
      ["c", 1],
    ]);
    expect(rows[1]).toEqual({ placeId: "c", score: null, weightTotal: 0, reviewCount: 0, editorialRank: 1 });
  });

  it("is empty with no reviews and no picks (until M3 brings reviews)", () => {
    expect(computePlaceScores([], new Map())).toEqual([]);
  });
});

describe("computeDishScores", () => {
  it("scores each dish at each place separately", () => {
    const rows = computeDishScores([
      { ...review("a", 5), dishId: "ramen" },
      { ...review("a", 3), dishId: "gyoza" },
      { ...review("b", 4), dishId: "ramen" },
      { ...review("a", 4), dishId: "ramen" },
    ]);
    expect(rows.map((r) => [r.placeId, r.dishId, r.reviewCount])).toEqual([
      ["a", "gyoza", 1],
      ["a", "ramen", 2],
      ["b", "ramen", 1],
    ]);
    expect(rows[1].weightTotal).toBeCloseTo(foodieScore([review("a", 5), review("a", 4)]).weightTotal);
  });
});
