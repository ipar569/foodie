import { describe, expect, it } from "vitest";
import { eq, inArray } from "drizzle-orm";
import { db, type Db } from "@/db";
import {
  dishScores,
  dishes,
  placeDishes,
  placeScores,
  places,
  reviewDishes,
  reviews,
  users,
} from "@/db/schema";
import type { EditorialList } from "@/lib/editorial";
import { runScoreJob } from "./job";
import { foodieScore, type ReviewerStats, type ScoredReview } from "./score";

const NOW = new Date("2026-12-01T00:00:00Z");
const DAY = 86_400_000;
const daysAgo = (n: number) => new Date(NOW.getTime() - n * DAY);

class Rollback extends Error {}

/** Runs `fn` in a transaction that is always rolled back, so the shared fixture is unchanged. */
async function inRolledBackTx(fn: (tx: Db) => Promise<void>) {
  try {
    await db().transaction(async (tx) => {
      await fn(tx);
      throw new Rollback();
    });
  } catch (e) {
    if (!(e instanceof Rollback)) throw e;
  }
}

const pick = (id: string) => ({ id, source: `test:${id}`, name: id });
const lists: EditorialList[] = [
  {
    slug: "a",
    title: "A",
    country: "nz",
    city: "auckland",
    blurb: "",
    places: [pick("cornercf"), pick("ramenya")],
  },
  // ramenya's best position is 1, from this list; closedsu is skipped (closed).
  {
    slug: "b",
    title: "B",
    country: "nz",
    city: "auckland",
    blurb: "",
    places: [pick("ramenya"), pick("closedsu")],
  },
];

type FixtureReview = {
  place: string;
  rating: number;
  ageDays: number;
  dish?: number; // rating for the place's ramen, if any
  state?: "visible" | "flagged" | "removed";
  incentivised?: boolean;
};

/** Fixture reviewers: account age and the reviews each wrote. */
const reviewers: Record<string, { accountAgeDays: number; reviews: FixtureReview[] }> = {
  ana: {
    accountAgeDays: 400,
    reviews: [
      { place: "ramenya", rating: 5, ageDays: 30, dish: 5 },
      { place: "pizzapl", rating: 4, ageDays: 400 },
      { place: "wgtnrmn", rating: 2, ageDays: 60, state: "flagged" },
    ],
  },
  ben: { accountAgeDays: 10, reviews: [{ place: "ramenya", rating: 3, ageDays: 5, dish: 4 }] },
  cat: {
    accountAgeDays: 100,
    reviews: [
      { place: "pizzapl", rating: 5, ageDays: 1, incentivised: true },
      { place: "wgtnrmn", rating: 1, ageDays: 1, state: "removed" },
    ],
  },
  // Enough regulars that Ramen Ya has the evidence for a score.
  ...Object.fromEntries(
    ["dan", "eve", "fay", "gus", "hal"].map((h, i) => [
      h,
      { accountAgeDays: 300, reviews: [{ place: "ramenya", rating: 4 + (i % 2), ageDays: 10 * i, dish: 4 }] },
    ]),
  ),
};

const counted = (r: FixtureReview) => (r.state ?? "visible") !== "removed";

/** The reviewer stats score.ts should see: from their counted (visible or flagged) reviews. */
function stats(who: string): ReviewerStats {
  const rs = reviewers[who].reviews.filter(counted).map((r) => r.rating);
  const mean = rs.reduce((a, b) => a + b, 0) / rs.length;
  const sd = Math.sqrt(rs.reduce((a, b) => a + (b - mean) ** 2, 0) / rs.length);
  return { reviewCount: rs.length, accountAgeDays: reviewers[who].accountAgeDays, ratingStdDev: sd };
}

/** What score.ts says, worked out from the fixture without the database. */
function expectedScore(place: string, dish = false) {
  const scoredReviews: ScoredReview[] = Object.entries(reviewers).flatMap(([who, r]) =>
    r.reviews
      .filter((x) => x.place === place && counted(x) && (!dish || x.dish !== undefined))
      .map((x) => ({
        rating: dish ? x.dish! : x.rating,
        ageDays: x.ageDays,
        reviewer: stats(who),
        flagged: x.state === "flagged",
        incentivised: x.incentivised ?? false,
      })),
  );
  return foodieScore(scoredReviews);
}

async function seedReviews(tx: Db) {
  const userRows = await tx
    .insert(users)
    .values(
      Object.entries(reviewers).map(([handle, r]) => ({ handle, createdAt: daysAgo(r.accountAgeDays) })),
    )
    .returning({ id: users.id, handle: users.handle });
  const userIds = Object.fromEntries(userRows.map((u) => [u.handle, u.id]));
  const ids = Object.fromEntries(
    (await tx.select({ id: places.id, shortId: places.shortId }).from(places)).map((p) => [p.shortId, p.id]),
  );
  const [ramen] = await tx.select({ id: dishes.id }).from(dishes).where(eq(dishes.slug, "ramen"));
  const [ramenAtRamenYa] = await tx
    .select({ id: placeDishes.id })
    .from(placeDishes)
    .where(eq(placeDishes.placeId, ids.ramenya));

  for (const [who, r] of Object.entries(reviewers)) {
    for (const x of r.reviews) {
      const [row] = await tx
        .insert(reviews)
        .values({
          userId: userIds[who],
          placeId: ids[x.place],
          rating: x.rating,
          createdAt: daysAgo(x.ageDays),
          moderationState: x.state ?? "visible",
          incentivised: x.incentivised ?? false,
        })
        .returning({ id: reviews.id });
      if (x.dish !== undefined) {
        await tx
          .insert(reviewDishes)
          .values({ reviewId: row.id, placeDishId: ramenAtRamenYa.id, rating: x.dish });
      }
    }
  }
  return { ids, ramenId: ramen.id };
}

const expected = {
  ramenya: expectedScore("ramenya"),
  pizzapl: expectedScore("pizzapl"),
  wgtnrmn: expectedScore("wgtnrmn"),
  cornercf: expectedScore("cornercf"),
  ramenDish: expectedScore("ramenya", true),
};

describe("runScoreJob", () => {
  it("writes place and dish scores that match score.ts, plus editorial ranks, and is re-runnable", async () => {
    await inRolledBackTx(async (tx) => {
      const { ids, ramenId } = await seedReviews(tx);
      const readPlaces = async () =>
        Object.fromEntries(
          (await tx.select().from(placeScores)).map((r) => [
            Object.keys(ids).find((k) => ids[k] === r.placeId),
            { ...r, placeId: undefined },
          ]),
        );

      const result = await runScoreJob(tx, { lists, now: NOW });
      expect(result).toEqual({
        places: 4,
        dishes: 1,
        reviews: 10,
        skippedPicks: ["b: closedsu (closedsu) is closed"],
        warnings: [
          'a: cornercf (cornercf) is now called "Corner Cafe"',
          'a: ramenya (ramenya) is now called "Ramen Ya"',
          'b: ramenya (ramenya) is now called "Ramen Ya"',
        ],
      });

      const rows = await readPlaces();
      // The fixture's own scores (e.g. Aardvark Eats' editorial pick) are replaced.
      expect(Object.keys(rows).sort()).toEqual(["cornercf", "pizzapl", "ramenya", "wgtnrmn"]);
      for (const [key, rank] of [
        ["ramenya", 1],
        ["pizzapl", null],
        ["wgtnrmn", null],
        ["cornercf", 1],
      ] as const) {
        const want = expected[key];
        if (want.score === null) expect(rows[key].score, key).toBeNull();
        else expect(rows[key].score, key).toBeCloseTo(want.score, 5);
        expect(rows[key].weightTotal, key).toBeCloseTo(want.weightTotal, 5);
        expect(rows[key].reviewCount, key).toBe(want.reviewCount);
        expect(rows[key].editorialRank, key).toBe(rank);
        expect(rows[key].computedAt).toEqual(NOW);
      }
      // Sanity: the reviews are enough for a score at Ramen Ya, and the flagged one counts for nothing.
      expect(rows.ramenya.score).not.toBeNull();
      expect(rows.wgtnrmn).toMatchObject({ score: null, weightTotal: 0, reviewCount: 1 });

      const dishRows = await tx.select().from(dishScores);
      expect(dishRows).toHaveLength(1);
      expect(dishRows[0]).toMatchObject({ placeId: ids.ramenya, dishId: ramenId, reviewCount: 7 });
      expect(dishRows[0].weightTotal).toBeCloseTo(expected.ramenDish.weightTotal, 5);
      expect(expected.ramenDish.score).not.toBeNull();
      expect(dishRows[0].score).toBeCloseTo(expected.ramenDish.score!, 5);

      // Re-running gives the same rows; dropping a list drops its picks' ranks.
      await runScoreJob(tx, { lists, now: NOW });
      expect(await readPlaces()).toEqual(rows);
      await runScoreJob(tx, { lists: [], now: NOW });
      const after = await readPlaces();
      expect(Object.keys(after).sort()).toEqual(["pizzapl", "ramenya", "wgtnrmn"]);
      expect(after.ramenya.editorialRank).toBeNull();
      expect(
        await tx
          .select()
          .from(dishScores)
          .where(inArray(dishScores.placeId, [ids.ramenya])),
      ).toHaveLength(1);
    });
  });
});
