/**
 * Cleaning a visitor's search text before it reaches SQL. Accents and case are left to
 * search_norm() in the database, so both sides of every comparison are normalised the same way.
 */

export const MAX_QUERY_LENGTH = 80;
/** The highest results page served, so a crafted URL can't ask for a huge offset. */
export const MAX_SEARCH_PAGE = 500;
/** Words used for the full-text part of a search; the rest still count for the other matches. */
export const MAX_QUERY_WORDS = 8;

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

/** Does the query have anything to search for: at least one letter or digit? */
export function hasWords(query: string): boolean {
  return /[\p{L}\p{N}]/u.test(query);
}

/** Shortest query, in letters and digits, that gets suggestions. */
export const MIN_SUGGEST_LENGTH = 2;

/** Is the (cleaned) query long enough to ask for suggestions? */
export function canSuggest(query: string): boolean {
  return query.replace(/[^\p{L}\p{N}]/gu, "").length >= MIN_SUGGEST_LENGTH;
}
