/**
 * Search: the one module pages and route handlers use to find places, dishes, cuisines and
 * suburbs from typed text. Postgres full-text + pg_trgm today (decision 10); if suggestions get
 * slow or miss, this module is what moves to Typesense, without changes to its callers.
 *
 * Matching is on search_norm(name) (lower case, accents and macrons removed; see
 * drizzle/0001_search_norm.sql), with the indexes from searchIndexes() in src/db/schema.ts.
 * A name matches the query when any of these hold:
 *   - it contains the query ("ponson" → Ponsonby, "men" → Ramen Ya);
 *   - it is similar overall, pg_trgm `%` at the default threshold 0.3 ("ramne" → Ramen);
 *   - the query is similar to part of it, `<%` at the default threshold 0.6;
 *   - every query word starts a word of the name, in any order ("ya ramen" → Ramen Ya).
 */
import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import type { PlaceRow } from "@/lib/queries/city";
import { openNowSql, type OpenAt } from "./open";
import { canSuggest, cleanQuery, hasWords, MAX_QUERY_WORDS, MAX_SEARCH_PAGE } from "./query";

export { canSuggest, cleanQuery, MAX_QUERY_LENGTH, MAX_SEARCH_PAGE, MIN_SUGGEST_LENGTH } from "./query";
export const SUGGEST_LIMITS = { places: 5, dishes: 4, cuisines: 3, suburbs: 3 } as const;
export const SEARCH_PAGE_SIZE = 20;

export interface CityRef {
  country: string;
  city: string;
}

export type Suggestion = {
  slug: string;
  name: string;
};

export type PlaceSuggestion = Suggestion & {
  shortId: string;
  suburb: string | null;
};

/** Suggestions grouped by kind, each group best match first. */
export interface Suggestions {
  dishes: Suggestion[];
  cuisines: Suggestion[];
  suburbs: Suggestion[];
  places: PlaceSuggestion[];
}

export interface SearchFilters extends CityRef {
  /** Category slug of kind cuisine. */
  cuisine?: string;
  /** Dish slug. */
  dish?: string;
  /** Area (suburb) slug within the city. */
  suburb?: string;
  /** Only places open at this local time (see ./open.ts). */
  openAt?: OpenAt;
  page?: number;
}

export interface SearchResults {
  rows: PlaceRow[];
  /** All matches, not just this page. */
  total: number;
  page: number;
}

const emptySuggestions = (): Suggestions => ({ dishes: [], cuisines: [], suburbs: [], places: [] });

/** The query as SQL: normalised text, and a prefix tsquery of its words. Null if it has no words. */
type Text = { q: SQL; ts: SQL };

function toText(query: string): Text | null {
  if (!hasWords(query)) return null;
  // Words are split out after search_norm, not before: unaccent turns some letters into
  // punctuation ("ŉ" → "'n"), which would break a tsquery built from the raw text. Each word
  // is then letters and digits only, "ramen:* & ya:*"; null (matches nothing) if none are left.
  const ts = sql`to_tsquery('simple', nullif(array_to_string((array(
    select w || ':*' from regexp_split_to_table(search_norm(${query}), '[^[:alnum:]]+') as w where w <> ''
  ))[1:${MAX_QUERY_WORDS}], ' & '), ''))`;
  return { q: sql`search_norm(${query})`, ts };
}

/** Does this name column match? Written to use the search indexes; see the module comment. */
function matches(name: SQL, t: Text): SQL {
  const n = sql`search_norm(${name})`;
  return sql`(${n} like '%' || ${t.q} || '%'
    or ${n} % ${t.q}
    or ${t.q} <% ${n}
    or to_tsvector('simple', ${n}) @@ ${t.ts})`;
}

/** 0..1, how well a name matches: exact, then starts with, then a word starts with, then similarity. */
function relevance(name: SQL, t: Text): SQL {
  const n = sql`search_norm(${name})`;
  return sql`greatest(
    (case
      when ${n} = ${t.q} then 1
      when ${n} like ${t.q} || '%' then 0.95
      when ${n} like '% ' || ${t.q} || '%' then 0.9
      when to_tsvector('simple', ${n}) @@ ${t.ts} then 0.85
      else 0
    end)::real,
    word_similarity(${t.q}, ${n}) * 0.8,
    similarity(${n}, ${t.q}) * 0.8)`;
}

/** Relevance of a dish by its name or best alias ("tonkotsu" → Ramen). */
function dishRelevance(t: Text): SQL {
  return sql`greatest(${relevance(sql`dh.name`, t)},
    coalesce((select max(${relevance(sql`al.alias`, t)}) from unnest(dh.aliases) as al(alias)), 0))`;
}

function dishMatches(t: Text): SQL {
  return sql`(${matches(sql`dh.name`, t)}
    or exists (select 1 from unnest(dh.aliases) as al(alias) where ${matches(sql`al.alias`, t)}))`;
}

const inCity = (c: CityRef) => sql`ci.country_code = ${c.country} and ci.slug = ${c.city}`;

/**
 * Suggestions for a search box: dishes, cuisines, suburbs and places in the city that match the
 * typed text. Dishes and cuisines are only suggested when an open place in the city has them.
 */
export async function suggest(query: string, city: CityRef): Promise<Suggestions> {
  const q = cleanQuery(query);
  if (!canSuggest(q)) return emptySuggestions();
  const t = toText(q);
  if (!t) return emptySuggestions();

  const d = db();
  // Some open place in the city links to it. A join, not `p.id in (...)`: that form rescans the
  // link table once per place (1 s for "pizz" on Auckland's 5,700 places).
  const openInCity = (links: SQL) => sql`exists (
    select 1 from ${links} join place p on p.id = l.place_id join city ci on ci.id = p.city_id
    where p.status = 'open' and ${inCity(city)})`;

  const [dishes, cuisines, suburbs, places] = await Promise.all([
    d.execute<Suggestion>(sql`
      select dh.slug, dh.name
      from dish dh
      where ${dishMatches(t)}
        and ${openInCity(sql`(select place_id from place_dish where dish_id = dh.id) l`)}
      order by ${dishRelevance(t)} desc, dh.name
      limit ${SUGGEST_LIMITS.dishes}
    `),
    d.execute<Suggestion>(sql`
      select c.slug, c.name
      from category c
      where c.kind = 'cuisine' and ${matches(sql`c.name`, t)}
        and ${openInCity(sql`(select place_id from place_category where category_id = c.id) l`)}
      order by ${relevance(sql`c.name`, t)} desc, c.name
      limit ${SUGGEST_LIMITS.cuisines}
    `),
    d.execute<Suggestion>(sql`
      select a.slug, a.name
      from area a join city ci on ci.id = a.city_id
      where ${inCity(city)} and ${matches(sql`a.name`, t)}
      order by ${relevance(sql`a.name`, t)} desc, a.name
      limit ${SUGGEST_LIMITS.suburbs}
    `),
    d.execute<PlaceSuggestion>(sql`
      select p.short_id as "shortId", p.slug, p.name, a.name as suburb
      from place p
      join city ci on ci.id = p.city_id
      left join area a on a.id = p.area_id
      left join place_score s on s.place_id = p.id
      where ${inCity(city)} and p.status = 'open' and ${matches(sql`p.name`, t)}
      order by ${relevance(sql`p.name`, t)} desc, s.score desc nulls last, p.name
      limit ${SUGGEST_LIMITS.places}
    `),
  ]);

  return {
    dishes: dishes.rows.map(({ slug, name }) => ({ slug, name })),
    cuisines: cuisines.rows.map(({ slug, name }) => ({ slug, name })),
    suburbs: suburbs.rows.map(({ slug, name }) => ({ slug, name })),
    places: places.rows.map(({ shortId, slug, name, suburb }) => ({ shortId, slug, name, suburb })),
  };
}

/**
 * Open places in the city matching the text by their own name, a dish they serve or their
 * cuisine, narrowed by the filters. Best match first, then Foodie Score, then name. With no
 * words in the query, every place that passes the filters is returned, by score.
 */
export async function search(query: string, filters: SearchFilters): Promise<SearchResults> {
  const t = toText(cleanQuery(query));
  const asked = Math.floor(filters.page ?? 1);
  const page = Number.isFinite(asked) && asked >= 1 ? Math.min(asked, MAX_SEARCH_PAGE) : 1;
  const offset = (page - 1) * SEARCH_PAGE_SIZE;

  // Dishes and cuisines matching the text; a place serving one matches, a little below a name match.
  const textCtes = t
    ? sql`dish_hit as (
        select dh.id, ${dishRelevance(t)} as rel from dish dh where ${dishMatches(t)}
      ),
      cuisine_hit as (
        select c.id, ${relevance(sql`c.name`, t)} as rel
        from category c where c.kind = 'cuisine' and ${matches(sql`c.name`, t)}
      ),`
    : sql``;
  const dishRel = sql`(select max(dh.rel) from place_dish pd join dish_hit dh on dh.id = pd.dish_id where pd.place_id = p.id)`;
  const cuisineRel = sql`(select max(ch.rel) from place_category pc join cuisine_hit ch on ch.id = pc.category_id where pc.place_id = p.id)`;
  const rel = t
    ? sql`greatest(${relevance(sql`p.name`, t)}, coalesce(${dishRel}, 0) * 0.8, coalesce(${cuisineRel}, 0) * 0.7)`
    : sql`0::real`;
  // Candidates first (index scans), so relevance is only worked out for places that match.
  const textMatch = t
    ? sql`p.id in (
        select p2.id from place p2 where ${matches(sql`p2.name`, t)}
        union all
        select pd.place_id from place_dish pd join dish_hit dh on dh.id = pd.dish_id
        union all
        select pc.place_id from place_category pc join cuisine_hit ch on ch.id = pc.category_id)`
    : sql`true`;

  const { cuisine, dish, suburb, openAt } = filters;
  const open = openAt ? openNowSql(sql`p.hours`, openAt) : sql`true`;
  const {
    rows: [result],
  } = await db().execute<{ total: number; rows: PlaceRow[] }>(sql`
    with ${textCtes}
    hit as (
      select p.id, p.name, ${rel} as rel
      from place p
      join city ci on ci.id = p.city_id
      where ${inCity(filters)} and p.status = 'open'
        and (${cuisine ?? null}::text is null or exists (
          select 1 from place_category pc join category c on c.id = pc.category_id
          where pc.place_id = p.id and c.kind = 'cuisine' and c.slug = ${cuisine ?? null}))
        and (${dish ?? null}::text is null or exists (
          select 1 from place_dish pd join dish d on d.id = pd.dish_id
          where pd.place_id = p.id and d.slug = ${dish ?? null}))
        and (${suburb ?? null}::text is null or exists (
          select 1 from area a where a.id = p.area_id and a.slug = ${suburb ?? null}))
        and ${open}
        and ${textMatch}
    ),
    page as (
      select h.id, h.name, h.rel, s.score
      from hit h left join place_score s on s.place_id = h.id
      order by h.rel desc, s.score desc nulls last, h.name, h.id
      limit ${SEARCH_PAGE_SIZE} offset ${offset}
    )
    select
      (select count(*) from hit)::int as total,
      coalesce((
        select json_agg(json_build_object(
          'shortId', p.short_id,
          'slug', p.slug,
          'name', p.name,
          'suburb', a.name,
          'score', pg.score,
          'lng', st_x(p.location),
          'lat', st_y(p.location),
          'cuisines', coalesce((
            select array_agg(distinct c.name order by c.name) from place_category pc
            join category c on c.id = pc.category_id where pc.place_id = p.id and c.kind = 'cuisine'), '{}'),
          'venueTypes', coalesce((
            select array_agg(distinct c.name order by c.name) from place_category pc
            join category c on c.id = pc.category_id where pc.place_id = p.id and c.kind = 'venue_type'), '{}'),
          'dishes', coalesce((
            select array_agg(distinct dh.name order by dh.name) from place_dish pd
            join dish dh on dh.id = pd.dish_id where pd.place_id = p.id), '{}')
        ) order by pg.rel desc, pg.score desc nulls last, pg.name, pg.id)
        from page pg join place p on p.id = pg.id left join area a on a.id = p.area_id
      ), '[]') as rows
  `);
  return { rows: result.rows, total: result.total, page };
}
