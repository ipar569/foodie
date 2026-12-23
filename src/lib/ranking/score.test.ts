import { describe, expect, it } from "vitest";
import { foodieScore, reviewerWeight, recencyDecay, trendScore, type ScoredReview } from "./score";

const regular = { reviewCount: 50, accountAgeDays: 400, ratingStdDev: 1.0 };
const brandNew = { reviewCount: 1, accountAgeDays: 1, ratingStdDev: 0 };
const review = (rating: number, reviewer = regular, ageDays = 30): ScoredReview => ({ rating, ageDays, reviewer });

describe("reviewerWeight", () => {
  it("gives experienced reviewers more weight than brand-new accounts", () => {
    expect(reviewerWeight(regular)).toBeGreaterThan(reviewerWeight(brandNew));
  });

  it("stays within [0.2, 2.0]", () => {
    expect(reviewerWeight(brandNew)).toBeGreaterThanOrEqual(0.2);
    expect(reviewerWeight({ reviewCount: 1e9, accountAgeDays: 1e5, ratingStdDev: 2 })).toBeLessThanOrEqual(2);
  });

  it("discounts reviewers who always give the same rating", () => {
    const alwaysFive = { reviewCount: 50, accountAgeDays: 400, ratingStdDev: 0 };
    expect(reviewerWeight(alwaysFive)).toBeLessThan(reviewerWeight(regular));
  });
});

describe("recencyDecay", () => {
  it("halves at the half-life", () => {
    expect(recencyDecay(730, 730)).toBeCloseTo(0.5);
  });
});

describe("foodieScore", () => {
  it("returns null score when there isn't enough evidence", () => {
    expect(foodieScore([review(5, brandNew)]).score).toBeNull();
  });

  it("shrinks a single 5-star toward the prior", () => {
    const { raw } = foodieScore([review(5)]);
    expect(raw).toBeGreaterThan(3);
    expect(raw).toBeLessThan(4);
  });

  it("ranks many good reviews above one perfect review", () => {
    const many = foodieScore(Array.from({ length: 40 }, () => review(4.6)));
    const one = foodieScore([review(5)]);
    expect(many.raw).toBeGreaterThan(one.raw);
  });

  it("converges to the weighted mean with lots of reviews", () => {
    const s = foodieScore(Array.from({ length: 500 }, () => review(4)));
    expect(s.score).toBeCloseTo(4, 1);
  });

  it("ignores flagged and incentivised reviews", () => {
    const base = foodieScore(Array.from({ length: 10 }, () => review(3)));
    const withBad = foodieScore([
      ...Array.from({ length: 10 }, () => review(3)),
      { ...review(5), flagged: true },
      { ...review(5), incentivised: true },
    ]);
    expect(withBad.raw).toBeCloseTo(base.raw);
  });
});

describe("trendScore", () => {
  it("is higher for a spike than for steady traffic", () => {
    expect(trendScore(100, 100)).toBeGreaterThan(trendScore(25, 100));
  });

  it("doesn't let tiny numbers look huge", () => {
    expect(trendScore(3, 0)).toBeLessThan(1);
  });
});
