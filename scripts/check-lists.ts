/**
 * Check the editorial lists in content/lists against the database (DATABASE_URL):
 *
 *   npm run lists:check
 *
 * Fails if a listed place is missing, closed or in another city. Run it after seeding or
 * refreshing a city's catalogue. File-level checks (shape, id typos) run in `npm test`.
 */
import { db } from "../src/db";
import { checkListsAgainstDb } from "../src/lib/editorial/check";
import { EDITORIAL_LISTS } from "../src/lib/editorial/lists";

async function main() {
  const d = db();
  try {
    const { errors, warnings } = await checkListsAgainstDb(d, EDITORIAL_LISTS);
    for (const w of warnings) console.warn(`warning: ${w}`);
    for (const e of errors) console.error(`error: ${e}`);
    const picks = EDITORIAL_LISTS.reduce((n, l) => n + l.places.length, 0);
    console.log(
      `${EDITORIAL_LISTS.length} lists, ${picks} picks: ${errors.length} errors, ${warnings.length} warnings`,
    );
    if (errors.length) process.exitCode = 1;
  } finally {
    await d.$client.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
