/**
 * Turns reviews and editorial picks into place_score and dish_score rows, using the Foodie
 * Score in ./score.ts. Pure: the database side is ./job.ts.
 */
import { foodieScore, type ScoredReview, type ScoreOptions } from "./score";

/** A review of a place, or one dish rating within a review, ready to score. */
export type ReviewInput = ScoredReview & { placeId: string };
export type DishRatingInput = ReviewInput & { dishId: string };

export type PlaceScoreRow = {
  placeId: string;
  score: number | null;
  weightTotal: number;
  reviewCount: number;
  editorialRank: number | null;
};

export type DishScoreRow = {
  placeId: string;
  dishId: string;
  score: number | null;
  weightTotal: number;
  reviewCount: number;
};

function groupBy<T>(xs: T[], key: (x: T) => string): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const x of xs) {
    const k = key(x);
    const group = out.get(k);
    if (group) group.push(x);
    else out.set(k, [x]);
  }
  return out;
}

/**
 * One row per place that has reviews or an editorial pick (`editorialRanks`: place id ->
 * best list position). Places with neither get no row, which reads the same as no score.
 */
export function computePlaceScores(
  reviews: ReviewInput[],
  editorialRanks: Map<string, number>,
  opts: ScoreOptions = {},
): PlaceScoreRow[] {
  const byPlace = groupBy(reviews, (r) => r.placeId);
  const placeIds = new Set([...byPlace.keys(), ...editorialRanks.keys()]);
  return [...placeIds].sort().map((placeId) => {
    const s = foodieScore(byPlace.get(placeId) ?? [], opts);
    return {
      placeId,
      score: s.score,
      weightTotal: s.weightTotal,
      reviewCount: s.reviewCount,
      editorialRank: editorialRanks.get(placeId) ?? null,
    };
  });
}

/** One row per dish rated at a place. */
export function computeDishScores(ratings: DishRatingInput[], opts: ScoreOptions = {}): DishScoreRow[] {
  const byDish = groupBy(ratings, (r) => `${r.placeId}:${r.dishId}`);
  return [...byDish.keys()].sort().map((key) => {
    const group = byDish.get(key)!;
    const s = foodieScore(group, opts);
    return {
      placeId: group[0].placeId,
      dishId: group[0].dishId,
      score: s.score,
      weightTotal: s.weightTotal,
      reviewCount: s.reviewCount,
    };
  });
}
