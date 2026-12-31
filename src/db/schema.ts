/**
 * Core data model. See docs/ARCHITECTURE.md.
 *
 * Global-ready: everything hangs off country -> region -> city -> area,
 * so adding a new country is data, not code.
 *
 * Requires the PostGIS extension: `CREATE EXTENSION IF NOT EXISTS postgis;`
 */
import {
  pgTable,
  pgEnum,
  text,
  integer,
  smallint,
  real,
  boolean,
  timestamp,
  date,
  uuid,
  jsonb,
  geometry,
  primaryKey,
  uniqueIndex,
  index,
  check,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
};

/**
 * Trigram (typos, partial words) and full-text (word prefixes in any order) indexes over
 * search_norm(name), the lower-cased, accent-free form defined in drizzle/0001_search_norm.sql.
 * Queries in src/lib/search must use the same expressions for these to apply.
 */
const searchIndexes = (table: string, name: AnyPgColumn) => [
  index(`${table}_name_search_trgm`).using("gin", sql`search_norm(${name}) gin_trgm_ops`),
  index(`${table}_name_search_fts`).using("gin", sql`to_tsvector('simple', search_norm(${name}))`),
];

/* ----------------------------- Geography ----------------------------- */

export const countries = pgTable("country", {
  code: text("code").primaryKey(), // ISO 3166-1 alpha-2, lowercase: "nz"
  name: text("name").notNull(),
  currency: text("currency").notNull(), // "NZD"
  locale: text("locale").notNull(), // "en-NZ"
  timezone: text("timezone").notNull(), // "Pacific/Auckland"
  isLive: boolean("is_live").default(false).notNull(),
});

export const regions = pgTable(
  "region",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    countryCode: text("country_code").notNull().references(() => countries.code),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
  },
  (t) => [uniqueIndex("region_country_slug").on(t.countryCode, t.slug)],
);

export const cities = pgTable(
  "city",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    countryCode: text("country_code").notNull().references(() => countries.code),
    regionId: uuid("region_id").references(() => regions.id),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    centre: geometry("centre", { type: "point", mode: "xy", srid: 4326 }),
  },
  (t) => [uniqueIndex("city_country_slug").on(t.countryCode, t.slug)],
);

/** Suburb / neighbourhood. `boundary` is a polygon used for ST_Contains lookups. */
export const areas = pgTable(
  "area",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    cityId: uuid("city_id").notNull().references(() => cities.id),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    /** Representative point (e.g. OSM place=suburb node); used for nearest-suburb fallback. */
    centre: geometry("centre", { type: "point", mode: "xy", srid: 4326 }),
    boundary: geometry("boundary", { type: "multipolygon", srid: 4326 }),
  },
  (t) => [
    uniqueIndex("area_city_slug").on(t.cityId, t.slug),
    index("area_centre_gix").using("gist", t.centre),
    index("area_boundary_gix").using("gist", t.boundary),
    ...searchIndexes("area", t.name),
  ],
);

/* ------------------------------- Places ------------------------------ */

export const placeStatus = pgEnum("place_status", ["open", "temporarily_closed", "closed"]);

export const places = pgTable(
  "place",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    shortId: text("short_id").notNull().unique(), // used in /place/<slug>-<shortid>
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    countryCode: text("country_code").notNull().references(() => countries.code),
    cityId: uuid("city_id").references(() => cities.id),
    areaId: uuid("area_id").references(() => areas.id),
    address: text("address"),
    location: geometry("location", { type: "point", mode: "xy", srid: 4326 }).notNull(),
    phone: text("phone"),
    website: text("website"),
    priceLevel: smallint("price_level"), // 1-4
    status: placeStatus("status").default("open").notNull(),
    openedOn: date("opened_on"), // from the source when known (OSM start_date); powers "New openings"
    /**
     * When a catalogue refresh first found this place; powers "New openings" when `opened_on` is
     * unknown. Null for places in a city's first import: they were already there, opened who knows when.
     */
    firstSeenAt: timestamp("first_seen_at", { withTimezone: true }),
    hours: jsonb("hours"), // PlaceHours (src/lib/hours): OSM, or owner-supplied once claimed
    claimedByUserId: uuid("claimed_by_user_id"),
    ...timestamps,
  },
  (t) => [
    index("place_location_gix").using("gist", t.location),
    index("place_city_idx").on(t.cityId),
    index("place_area_idx").on(t.areaId),
    ...searchIndexes("place", t.name),
  ],
);

/**
 * Link to an external source. ONLY ids and licence metadata are stored here.
 * Third-party content (e.g. Google ratings/reviews) is fetched live for display
 * and never persisted. See docs/DATA_SOURCES.md.
 */
export const externalRefs = pgTable(
  "external_ref",
  {
    placeId: uuid("place_id").notNull().references(() => places.id, { onDelete: "cascade" }),
    source: text("source").notNull(), // "google" | "osm" | "foursquare" | "tripadvisor" ...
    externalId: text("external_id").notNull(),
    licence: text("licence"), // "ODbL", "Google Maps Platform ToS", ...
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
  },
  (t) => [
    primaryKey({ columns: [t.placeId, t.source] }),
    uniqueIndex("external_ref_source_id").on(t.source, t.externalId),
  ],
);

/* ------------------------- Categories & dishes ----------------------- */

export const categoryKind = pgEnum("category_kind", ["cuisine", "venue_type", "feature"]);

/** e.g. cuisine:"Japanese", venue_type:"Cafe", feature:"Vegan-friendly" */
export const categories = pgTable(
  "category",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    kind: categoryKind("kind").notNull(),
  },
  (t) => [...searchIndexes("category", t.name)],
);

export const placeCategories = pgTable(
  "place_category",
  {
    placeId: uuid("place_id").notNull().references(() => places.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id").notNull().references(() => categories.id),
  },
  (t) => [primaryKey({ columns: [t.placeId, t.categoryId] })],
);

/** Canonical dish, e.g. "Ramen", "Laksa", "Flat white". Dishes are first-class. */
export const dishes = pgTable(
  "dish",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    categoryId: uuid("category_id").references(() => categories.id),
    aliases: text("aliases").array(), // "tonkotsu ramen", "shoyu ramen"...
  },
  (t) => [...searchIndexes("dish", t.name)],
);

/** A dish as served at a specific place (menu item). */
export const placeDishes = pgTable(
  "place_dish",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    placeId: uuid("place_id").notNull().references(() => places.id, { onDelete: "cascade" }),
    dishId: uuid("dish_id").notNull().references(() => dishes.id),
    menuName: text("menu_name"), // what the place calls it
    priceCents: integer("price_cents"),
  },
  (t) => [uniqueIndex("place_dish_unique").on(t.placeId, t.dishId, t.menuName)],
);

/* ------------------------- Users & reviews --------------------------- */

export const users = pgTable("app_user", {
  id: uuid("id").defaultRandom().primaryKey(),
  handle: text("handle").notNull().unique(),
  displayName: text("display_name"),
  homeCityId: uuid("home_city_id").references(() => cities.id),
  ...timestamps,
});

/**
 * 1 Worst place ever · 2 Don't go there · 3 It's okay · 4 Pretty good · 5 Best place on earth
 */
export const reviews = pgTable(
  "review",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    placeId: uuid("place_id").notNull().references(() => places.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    rating: smallint("rating").notNull(),
    body: text("body"),
    visitedOn: date("visited_on"),
    incentivised: boolean("incentivised").default(false).notNull(), // Fair Trading Act disclosure
    moderationState: text("moderation_state").default("visible").notNull(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("review_one_per_user_place").on(t.placeId, t.userId),
    check("review_rating_range", sql`${t.rating} between 1 and 5`),
  ],
);

export const reviewDishes = pgTable(
  "review_dish",
  {
    reviewId: uuid("review_id").notNull().references(() => reviews.id, { onDelete: "cascade" }),
    placeDishId: uuid("place_dish_id").notNull().references(() => placeDishes.id),
    rating: smallint("rating").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.reviewId, t.placeDishId] }),
    check("review_dish_rating_range", sql`${t.rating} between 1 and 5`),
  ],
);

/* ------------------------------ Lists -------------------------------- */

export const listVisibility = pgEnum("list_visibility", ["private", "unlisted", "public"]);

export const savedLists = pgTable("saved_list", {
  id: uuid("id").defaultRandom().primaryKey(),
  shortId: text("short_id").notNull().unique(), // /list/<shortid>
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  visibility: listVisibility("visibility").default("private").notNull(),
  ...timestamps,
});

export const savedListItems = pgTable(
  "saved_list_item",
  {
    listId: uuid("list_id").notNull().references(() => savedLists.id, { onDelete: "cascade" }),
    placeId: uuid("place_id").notNull().references(() => places.id, { onDelete: "cascade" }),
    note: text("note"),
    position: integer("position").default(0).notNull(),
    addedAt: timestamp("added_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.listId, t.placeId] })],
);

/* ------------------------ Scores & engagement ------------------------ */

/**
 * Materialised Foodie Score, written by `npm run scores:compute` (src/lib/ranking/job.ts) for
 * places with reviews or an editorial pick. See docs/RANKING.md.
 */
export const placeScores = pgTable("place_score", {
  placeId: uuid("place_id").primaryKey().references(() => places.id, { onDelete: "cascade" }),
  score: real("score"), // null = not enough reviews yet
  weightTotal: real("weight_total").notNull(),
  reviewCount: integer("review_count").notNull(),
  /** Best 1-based position in any editorial list (content/lists); null = not picked. Ranks after score. */
  editorialRank: integer("editorial_rank"),
  trend: real("trend"),
  computedAt: timestamp("computed_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Foodie Score for one dish at one place, from dish ratings in reviews. Same job and formula. */
export const dishScores = pgTable(
  "dish_score",
  {
    placeId: uuid("place_id").notNull().references(() => places.id, { onDelete: "cascade" }),
    dishId: uuid("dish_id").notNull().references(() => dishes.id, { onDelete: "cascade" }),
    score: real("score"), // null = not enough ratings yet
    weightTotal: real("weight_total").notNull(),
    reviewCount: integer("review_count").notNull(),
    computedAt: timestamp("computed_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.placeId, t.dishId] }), index("dish_score_dish_idx").on(t.dishId)],
);

export const engagementType = pgEnum("engagement_type", ["view", "save", "list_add", "share", "review"]);

/**
 * What visitors look at and share, for trending (M4-01). Written by src/lib/engagement/record.ts.
 * Never add anything about the visitor (IP address, browser, session or user id).
 */
export const engagementEvents = pgTable(
  "engagement_event",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    placeId: uuid("place_id").references(() => places.id, { onDelete: "cascade" }),
    dishId: uuid("dish_id").references(() => dishes.id),
    /** The city whose dish page it was; null for a place, which knows its own city. */
    cityId: uuid("city_id").references(() => cities.id),
    type: engagementType("type").notNull(),
    /** Start of the hour, so events sent together can't be traced back to one visit. */
    occurredAt: timestamp("occurred_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("engagement_place_time").on(t.placeId, t.occurredAt),
    index("engagement_dish_city_time").on(t.dishId, t.cityId, t.occurredAt),
  ],
);
