/**
 * Editorial lists: hand-picked places, written as reviewed JSON files in content/lists/ and
 * bundled at build time (see ./lists.ts). Each place carries its id twice over: the place's
 * short id and the source key it is derived from, so a mistyped id fails the unit tests
 * without a database. Whether the place still exists is checked against the database by
 * `npm run lists:check` (./check.ts).
 */
import { getCity } from "@/config/regions";
import { shortIdFor } from "@/lib/osm/normalise";

export type EditorialPlace = {
  /** The place's short id, as in /place/<slug>-<id>. */
  id: string;
  /** The source key the id is derived from, e.g. "osm:node/123". */
  source: string;
  /** The place's name, for reviewers; the page shows the name from the database. */
  name: string;
  /** Optional line about this pick. */
  note?: string;
};

export type EditorialList = {
  slug: string;
  title: string;
  country: string;
  city: string;
  blurb: string;
  /** In list order: the first place is the top pick. */
  places: EditorialPlace[];
};

export const LIMITS = { title: 80, blurb: 300, note: 200, places: 30 } as const;

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SHORT_ID = /^[0-9a-z]{8}$/;
const SOURCE = /^[a-z]+:\S+$/;
const LIST_KEYS = ["slug", "title", "country", "city", "blurb", "places"];
const PLACE_KEYS = ["id", "source", "name", "note"];

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function text(v: unknown, field: string, max: number, problems: string[]): string {
  if (typeof v !== "string" || !v.trim()) problems.push(`${field} must be a non-empty string`);
  else if (v.length > max) problems.push(`${field} is longer than ${max} characters`);
  return typeof v === "string" ? v : "";
}

function unknownKeys(o: Record<string, unknown>, allowed: string[], where: string, problems: string[]) {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) problems.push(`${where}: unknown field "${k}"`);
}

/**
 * Checks one list file's contents and returns it typed. Throws, listing every problem,
 * if anything is wrong. `file` is the file name, e.g. "auckland-ramen.json".
 */
export function parseList(file: string, raw: unknown): EditorialList {
  const problems: string[] = [];
  if (!isObject(raw)) throw new Error(`${file}: must be a JSON object`);
  unknownKeys(raw, LIST_KEYS, "list", problems);

  const slug = text(raw.slug, "slug", 80, problems);
  if (slug && !SLUG.test(slug)) problems.push(`slug "${slug}" must be lower-case words joined by "-"`);
  if (slug && `${slug}.json` !== file) problems.push(`slug "${slug}" must match the file name`);
  const title = text(raw.title, "title", LIMITS.title, problems);
  const blurb = text(raw.blurb, "blurb", LIMITS.blurb, problems);
  const country = text(raw.country, "country", 2, problems);
  const city = text(raw.city, "city", 60, problems);
  if (country && city && !getCity(country, city))
    problems.push(`city "${country}/${city}" is not in src/config/regions.ts`);
  if (country !== country.toLowerCase() || city !== city.toLowerCase())
    problems.push("country and city must be lower case");

  const places: EditorialPlace[] = [];
  if (!Array.isArray(raw.places) || raw.places.length === 0)
    problems.push("places must be a non-empty array");
  else if (raw.places.length > LIMITS.places) problems.push(`places has more than ${LIMITS.places} entries`);
  const seen = new Set<string>();
  for (const [i, p] of (Array.isArray(raw.places) ? raw.places : []).entries()) {
    const where = `places[${i}]`;
    if (!isObject(p)) {
      problems.push(`${where} must be an object`);
      continue;
    }
    unknownKeys(p, PLACE_KEYS, where, problems);
    const id = text(p.id, `${where}.id`, 8, problems);
    const source = text(p.source, `${where}.source`, 100, problems);
    const name = text(p.name, `${where}.name`, 200, problems);
    if (id && !SHORT_ID.test(id))
      problems.push(`${where}.id "${id}" is not a place id (8 lower-case letters or digits)`);
    if (source && !SOURCE.test(source))
      problems.push(`${where}.source "${source}" must look like "osm:node/123"`);
    if (id && source && SHORT_ID.test(id) && shortIdFor(source) !== id) {
      problems.push(
        `${where}.id "${id}" does not match its source "${source}" (expected "${shortIdFor(source)}")`,
      );
    }
    if (id && seen.has(id)) problems.push(`${where}.id "${id}" is listed twice`);
    seen.add(id);
    const place: EditorialPlace = { id, source, name };
    if (p.note !== undefined) place.note = text(p.note, `${where}.note`, LIMITS.note, problems);
    places.push(place);
  }

  if (problems.length) throw new Error(`${file}:\n  - ${problems.join("\n  - ")}`);
  return { slug, title, country, city, blurb, places };
}

/** Parses every list file (keys are file names). Slugs are unique because they match the file names. */
export function loadLists(files: Record<string, unknown>): EditorialList[] {
  return Object.entries(files)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([file, raw]) => parseList(file, raw));
}

/**
 * Editorial rank per place short id: its best (lowest) 1-based position across all lists.
 * Places in no list have no rank. Used as the tiebreak after the Foodie Score.
 */
export function editorialRanks(lists: EditorialList[]): Map<string, number> {
  const ranks = new Map<string, number>();
  for (const list of lists) {
    list.places.forEach((p, i) => {
      const rank = i + 1;
      if (rank < (ranks.get(p.id) ?? Infinity)) ranks.set(p.id, rank);
    });
  }
  return ranks;
}

export const listsForCity = (lists: EditorialList[], country: string, city: string) =>
  lists.filter((l) => l.country === country && l.city === city);
