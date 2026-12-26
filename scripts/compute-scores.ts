/**
 * Recompute Foodie Scores from reviews and editorial picks (DATABASE_URL):
 *
 *   npm run scores:compute
 *
 * Rewrites place_score and dish_score; safe to re-run. See src/lib/ranking/job.ts.
 * Editorial picks that can't be found are reported and skipped (`npm run lists:check` fails on them).
 */
import { db } from "../src/db";
import { runScoreJob } from "../src/lib/ranking/job";

async function main() {
  const d = db();
  try {
    const r = await runScoreJob(d);
    for (const w of r.warnings) console.warn(`warning: ${w}`);
    for (const s of r.skippedPicks) console.warn(`skipped editorial pick: ${s}`);
    console.log(`place_score: ${r.places} rows, dish_score: ${r.dishes} rows, from ${r.reviews} reviews`);
  } finally {
    await d.$client.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
