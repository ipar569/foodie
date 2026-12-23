/**
 * Cleaning a visitor's search text before it reaches SQL. Accents and case are left to
 * search_norm() in the database, so both sides of every comparison are normalised the same way.
 */

export const MAX_QUERY_LENGTH = 80;
const MAX_WORDS = 8;

/**
 * Keep letters (with their accents), digits, apostrophes, hyphens and ampersands; turn
 * everything else into single spaces. Anything that is not a string becomes "".
 * The result never contains LIKE wildcards (% _) or tsquery operators.
 */
export function cleanQuery(input: unknown): string {
  if (typeof input !== "string") return "";
  return input
    .normalize("NFC")
    .replace(/[^\p{L}\p{M}\p{N}'’&-]+/gu, " ")
    .trim()
    .slice(0, MAX_QUERY_LENGTH)
    .trim();
}

/**
 * The words of a cleaned query as a prefix tsquery, "ramen:* & ya:*": every word must start a
 * word of the name, in any order. Words are letters and digits only, so the string is safe to
 * pass to to_tsquery. Null when there are no words.
 */
export function prefixTsQuery(query: string): string | null {
  const words = query
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean)
    .slice(0, MAX_WORDS);
  return words.length ? words.map((w) => `${w}:*`).join(" & ") : null;
}
