/**
 * Foodie Score: a Tabelog-style, credibility-weighted Bayesian rating.
 * See docs/RANKING.md for the reasoning.
 */

export const RATING_LABELS = {
  1: "Worst place ever",
  2: "Don't go there",
  3: "It's okay",
  4: "Pretty good",
  5: "Best place on earth",
} as const;

export type Rating = keyof typeof RATING_LABELS;

export interface ReviewerStats {
  /** Total reviews the reviewer has written. */
  reviewCount: number;
  /** Account age in days. */
  accountAgeDays: number;
  /** Standard deviation of the reviewer's ratings (0 = always the same rating). */
  ratingStdDev: number;
}

export interface ScoredReview {
  rating: number; // 1-5
  ageDays: number; // days since the review was written
  reviewer: ReviewerStats;
  flagged?: boolean;
  incentivised?: boolean;
}

export interface ScoreOptions {
  /** Prior mean, e.g. the city/cuisine average. */
  priorMean?: number;
  /** Prior strength, in "review-weight units". */
  priorWeight?: number;
  /** Half-life for recency decay, in days. */
  halfLifeDays?: number;
  /** Below this total weight we don't show a score. */
  minWeightToShow?: number;
}

export const DEFAULTS: Required<ScoreOptions> = {
  priorMean: 3.0,
  priorWeight: 5,
  halfLifeDays: 730,
  minWeightToShow: 3,
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** How much a single reviewer's opinion counts, in [0.2, 2.0]. */
export function reviewerWeight(r: ReviewerStats): number {
  // Experience: grows with log(review count), saturating.
  const experience = 0.5 + 0.5 * Math.log10(1 + Math.max(0, r.reviewCount)); // 1 review≈0.65, 10≈1.02, 100≈1.5
  // New accounts count for less for their first ~30 days.
  const tenure = clamp(r.accountAgeDays / 30, 0.3, 1);
  // Reviewers who give every place the same rating carry less information.
  const discernment = r.reviewCount >= 5 ? clamp(r.ratingStdDev / 0.8, 0.4, 1) : 1;
  return clamp(experience * tenure * discernment, 0.2, 2.0);
}

export function recencyDecay(ageDays: number, halfLifeDays = DEFAULTS.halfLifeDays): number {
  return Math.pow(0.5, Math.max(0, ageDays) / halfLifeDays);
}

export function reviewWeight(review: ScoredReview, opts: ScoreOptions = {}): number {
  if (review.flagged || review.incentivised) return 0;
  const { halfLifeDays } = { ...DEFAULTS, ...opts };
  return reviewerWeight(review.reviewer) * recencyDecay(review.ageDays, halfLifeDays);
}

export interface FoodieScore {
  /** Score rounded to 2 decimals, or null if there's not enough evidence. */
  score: number | null;
  /** Unrounded Bayesian estimate (useful for sorting). */
  raw: number;
  weightTotal: number;
  reviewCount: number;
}

/** score = (C·m + Σ wᵢ·rᵢ) / (C + Σ wᵢ) */
export function foodieScore(reviews: ScoredReview[], opts: ScoreOptions = {}): FoodieScore {
  const o = { ...DEFAULTS, ...opts };
  let sumW = 0;
  let sumWR = 0;
  for (const r of reviews) {
    if (r.rating < 1 || r.rating > 5) continue;
    const w = reviewWeight(r, o);
    sumW += w;
    sumWR += w * r.rating;
  }
  const raw = (o.priorWeight * o.priorMean + sumWR) / (o.priorWeight + sumW);
  return {
    score: sumW >= o.minWeightToShow ? Math.round(raw * 100) / 100 : null,
    raw,
    weightTotal: sumW,
    reviewCount: reviews.length,
  };
}

/**
 * Trending ratio: recent engagement vs. the baseline weekly rate.
 * `k` smooths tiny numbers so 2 views vs 0 doesn't look like a 200% spike.
 */
export function trendScore(last7d: number, prev28d: number, k = 10): number {
  return (last7d + 1) / (prev28d / 4 + k);
}
