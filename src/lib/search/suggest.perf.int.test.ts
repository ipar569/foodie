import { describe, expect, it } from "vitest";
import { BULK_CITY } from "../../../test/integration/bulk";
import { suggest } from ".";

/** The M1-05 target for suggestions as you type. */
const P95_BUDGET_MS = 150;

/** What people type, one keystroke at a time from two letters, plus typos and macron-free spellings. */
const WORDS = [
  "ramen",
  "dumplings",
  "golden dragon",
  "pizza",
  "fish and chips",
  "ponsonby",
  "japanese",
  "kowhai cafe",
];
const TYPOS = [
  "ramne",
  "dumplngs",
  "piza",
  "mangere",
  "orakei",
  "tui",
  "pohutukawa",
  "butter chiken",
  "noodel bar",
];
const QUERIES = [
  ...WORDS.flatMap((w) => Array.from({ length: w.length - 1 }, (_, i) => w.slice(0, i + 2))),
  ...TYPOS,
];

const percentile = (sorted: number[], p: number) =>
  sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)];

// Data: the synthetic Auckland-sized city from test/integration/bulk.ts (5,700 places, 360 suburbs).
describe("suggest performance", () => {
  it(`answers in under ${P95_BUDGET_MS} ms at p95 on an Auckland-sized city`, async () => {
    // Sanity: the data is there, so fast answers aren't empty ones.
    expect((await suggest("ramen", BULK_CITY)).dishes.map((d) => d.name)).toEqual(["Ramen"]);
    expect((await suggest("mangere", BULK_CITY)).suburbs.length).toBeGreaterThan(0);

    for (const q of QUERIES) await suggest(q, BULK_CITY); // warm the connection pool and caches

    const times: number[] = [];
    for (let round = 0; round < 2; round++) {
      for (const q of QUERIES) {
        const start = performance.now();
        await suggest(q, BULK_CITY);
        times.push(performance.now() - start);
      }
    }
    times.sort((a, b) => a - b);
    const p50 = percentile(times, 0.5);
    const p95 = percentile(times, 0.95);
    console.log(
      `suggest: ${times.length} queries, p50 ${p50.toFixed(1)} ms, p95 ${p95.toFixed(1)} ms, max ${times.at(-1)!.toFixed(1)} ms`,
    );
    expect(p95).toBeLessThan(P95_BUDGET_MS);
  }, 120_000);
});
