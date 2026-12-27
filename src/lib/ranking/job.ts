/**
 * The score job (`npm run scores:compute`): rewrites place_score and dish_score from reviews
 * and the editorial lists. Safe to re-run: each run replaces both tables in one transaction,
 * so readers see either the old scores or the new ones, and a place that loses its last
 * review or pick loses its row.
 *
 * Reviews: "visible" ones count; "flagged" ones are kept with zero weight (see score.ts);
 * anything else (removed, pending) is left out. Reviewer stats come from the same reviews.
 */
import { sql } from "drizzle-orm";
import type { Db } from "@/db";
import { dishScores, placeScores } from "@/db/schema";
import { editorialRanks, type EditorialList } from "@/lib/editorial";
import { checkListsAgainstDb } from "@/lib/editorial/check";
import { EDITORIAL_LISTS } from "@/lib/editorial/lists";
import { computeDishScores, computePlaceScores, type DishRatingInput, type ReviewInput } from "./compute";

const CHUNK = 1000;

export type ScoreJobResult = {
  places: number;
  dishes: number;
  reviews: number;
  /** Editorial picks left out because the place is missing, closed or in another city. */
  skippedPicks: string[];
  /** Editorial picks whose place has been renamed since the list was written. */
  warnings: string[];
};

type ReviewRow = {
  placeId: string;
  dishId: string | null;
  rating: number;
  ageDays: number;
  reviewerReviewCount: number;
  reviewerAgeDays: number;
  reviewerStdDev: number;
  flagged: boolean;
  incentivised: boolean;
};

function toInput(r: ReviewRow): ReviewInput {
  return {
    placeId: r.placeId,
    rating: r.rating,
    ageDays: r.ageDays,
    reviewer: {
      reviewCount: r.reviewerReviewCount,
      accountAgeDays: r.reviewerAgeDays,
      ratingStdDev: r.reviewerStdDev,
    },
    flagged: r.flagged,
    incentivised: r.incentivised,
  };
}

/** Reviews (dishId null) and dish ratings, with what score.ts needs about each reviewer. */
async function loadReviews(d: Db, now: Date): Promise<ReviewRow[]> {
  const at = now.toISOString();
  const { rows } = await d.execute<ReviewRow>(sql`
    with counted as (
      select * from review where moderation_state in ('visible', 'flagged')
    ),
    reviewer as (
      select user_id, count(*)::int as n, coalesce(stddev_pop(rating), 0)::float8 as sd
      from counted group by user_id
    ),
    scored as (
      select
        r.id,
        r.place_id,
        r.rating,
        extract(epoch from (${at}::timestamptz - r.created_at))::float8 / 86400 as age_days,
        rv.n,
        extract(epoch from (${at}::timestamptz - u.created_at))::float8 / 86400 as reviewer_age_days,
        rv.sd,
        r.moderation_state = 'flagged' as flagged,
        r.incentivised
      from counted r
      join app_user u on u.id = r.user_id
      join reviewer rv on rv.user_id = r.user_id
    )
    select
      s.place_id as "placeId", null::uuid as "dishId", s.rating, s.age_days as "ageDays",
      s.n as "reviewerReviewCount", s.reviewer_age_days as "reviewerAgeDays", s.sd as "reviewerStdDev",
      s.flagged, s.incentivised
    from scored s
    union all
    select
      pd.place_id, pd.dish_id, rd.rating, s.age_days,
      s.n, s.reviewer_age_days, s.sd,
      s.flagged, s.incentivised
    from scored s
    join review_dish rd on rd.review_id = s.id
    join place_dish pd on pd.id = rd.place_dish_id
  `);
  return [...rows];
}

function chunks<T>(xs: T[], n = CHUNK): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < xs.length; i += n) out.push(xs.slice(i, i + n));
  return out;
}

export async function runScoreJob(
  d: Db,
  { lists = EDITORIAL_LISTS, now = new Date() }: { lists?: EditorialList[]; now?: Date } = {},
): Promise<ScoreJobResult> {
  return d.transaction(async (tx) => {
    // One run at a time; readers are not blocked.
    await tx.execute(sql`lock table place_score, dish_score in share row exclusive mode`);

    const picks = await checkListsAgainstDb(tx, lists);
    const ranks = new Map<string, number>();
    for (const [shortId, rank] of editorialRanks(picks.valid)) ranks.set(picks.placeIds.get(shortId)!, rank);

    const rows = await loadReviews(tx, now);
    const reviews = rows.filter((r) => r.dishId === null).map(toInput);
    const dishRatings: DishRatingInput[] = rows
      .filter((r) => r.dishId !== null)
      .map((r) => ({ ...toInput(r), dishId: r.dishId! }));

    const placeRows = computePlaceScores(reviews, ranks);
    const dishRows = computeDishScores(dishRatings);

    await tx.delete(placeScores);
    await tx.delete(dishScores);
    for (const c of chunks(placeRows))
      await tx.insert(placeScores).values(c.map((r) => ({ ...r, computedAt: now })));
    for (const c of chunks(dishRows))
      await tx.insert(dishScores).values(c.map((r) => ({ ...r, computedAt: now })));

    return {
      places: placeRows.length,
      dishes: dishRows.length,
      reviews: reviews.length,
      skippedPicks: picks.errors,
      warnings: picks.warnings,
    };
  });
}
