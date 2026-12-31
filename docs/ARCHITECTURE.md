# Architecture

## Stack

| Layer | Choice | Why |
|---|---|---|
| Web app | **Next.js (App Router) + TypeScript** | Server rendering and ISR are essential for SEO ("best X in Y" pages); one codebase for UI and API |
| Styling | Tailwind CSS | Fast iteration, small CSS |
| Database | **PostgreSQL + PostGIS** (Neon Free, reached through Cloudflare Hyperdrive; decision 7) | Geo queries ("near me", within suburb polygon), full-text search, JSONB, one database for everything early on |
| ORM | **Drizzle** | Type-safe, SQL-like, light; good PostGIS support via custom types |
| Auth (Phase 2) | Better Auth recommended (decision 9 open) | Magic link + Google/Apple; users stay in our database; free |
| Search | Postgres full-text + `pg_trgm` behind one search module → Typesense if suggestions get slow or miss | Search is the home page, so it must feel instant; the module makes the swap invisible to pages |
| Maps | MapLibre + OpenFreeMap tiles (free, no key) for our own data | Google data is never drawn on our map (see DATA_SOURCES.md) |
| Jobs | GitHub Actions cron → queue (e.g. Inngest/Trigger.dev) later | Ingestion, score recompute, trending, widget data |
| Images | Cloudflare R2 + Next/Image | 10 GB free, no egress fees |
| Hosting | **Cloudflare Workers via OpenNext**, Free plan first, Workers Paid (US$5/month) when limits bite; Workers KV for the Next.js cache; Cloudflare DNS (decision 6, [ADR 0003](adr/0003-hosting.md)) | US$0 at first and US$5/month at most until traffic is large; supports Next.js 16 and `"use cache"`; app, cache, photos and DNS on one account (R2 needs a card on file, so it waits until photos need it). Netlify Free is the fallback |
| Analytics | Cloudflare Web Analytics or Umami free tier + Google Search Console | Privacy-friendly, no cookies, free |
| CI | GitHub Actions: lint, typecheck, test, build | |

Every choice starts on a free tier and is swapped for a paid one only under the upgrade rule in
[MONETISATION.md](MONETISATION.md#cost-control-free-first-pay-later). Agreed and open decisions:
[DECISIONS.md](DECISIONS.md).

## URL structure (global-ready)

```
/                                   → home: search box first, then widgets for the visitor's city (detected or last chosen)
/nz                                 → country home: same search-first layout, widgets across the country
/search?q=                          → search results with filters and a map toggle (not indexed)
/nz/auckland                        → city
/nz/auckland/ponsonby               → suburb
/nz/auckland/cuisine/japanese       → cuisine in city
/nz/auckland/dish/ramen             → best ramen in Auckland (dish ranking)
/nz/auckland/new                    → new openings in the city
/nz/auckland/lists                  → the city's editorial lists; /nz/auckland/lists/<slug> → one list
/near                               → places near the visitor (asks the browser; not indexed)
/place/<slug>-<shortid>             → place page (canonical, location-independent)
/list/<shortid>                     → shared user list
/u/<handle>                         → user profile
```

## Home page and search

- The search box renders first; widgets stream in after it, so search is usable before they load.
- Widgets are server components reading precomputed tables (scores, trending) that the scheduled jobs fill,
  cached per city for an hour.
- Widget list and order per city live in configuration, not code (`src/config/home.ts`). Each widget's
  "See all" leads to a full page: the city page (top places), the dish page (best of a dish, which rotates
  daily among the city's most common dishes), `/nz/auckland/new`, `/nz/auckland/lists/<slug>` and `/near`.
- "Near you" is the one widget that runs in the browser: it asks for the position only when the visitor
  presses its button (or straight away if they have already allowed the site), sends it in a POST body to
  `/api/nearby` (never in a URL), and the server rounds it to about 100 m before querying. Nothing is stored;
  answers are cached per rounded spot for an hour.
- City pages at a suburb's depth (`new`, `lists`) win over suburbs, so the OSM import never gives a suburb
  one of those slugs (`RESERVED_SUBURB_SLUGS`).
- Suggestions come from a route handler over the full-text and trigram indexes (target under 150 ms).
  Pages and route handlers search only through `src/lib/search` (`suggest`, `search`). It matches on
  `search_norm(name)` (lower case, accents and macrons removed), so "Mangere" finds Māngere, tolerates typos
  ("ramne" finds Ramen) and partial words, and finds places by a dish they serve or their cuisine.
  Enter opens `/search` with filters (cuisine, dish, suburb, open now) and a map toggle. "Open now" is a SQL
  condition on the stored weekly hours (`src/lib/search/open.ts`), so results still page in the database.
- Engagement events (M2-09) feed trending. Place and dish pages count a view, and the place page's Share button
  counts a share. The browser keeps them in memory, counts each once per page load, and sends them in one
  beacon to `/api/events` when the visitor leaves or switches away; the route stores the batch with one insert.
  A row says what, which type and the hour, and nothing about who: no IP address, browser, session or user id.
  The hour, not the exact time, so events from one visit can't be linked. Counting in the browser also covers
  cached pages and leaves out crawlers that don't run scripts. The route is public and has no rate limit, so
  treat the counts as gameable until trending adds its own checks (M4-01).
- A place page's Google rating is fetched live by a route handler only when the visitor taps for it, and is
  never stored. A daily quota on the Places API keeps it inside Google's free allowance; past the cap the
  page shows a "View on Google Maps" link instead.

## Data model (core)

See [`src/db/schema.ts`](../src/db/schema.ts).

```
country ─< region ─< city ─< area (suburb)
                         │
place ──────────────────┘ (area_id, PostGIS point)
 ├─< place_category >─ category (cuisine / type: "Japanese", "Cafe", "Bakery")
 ├─< place_dish >─ dish (canonical dishes: "Ramen", "Laksa"; dish has a type/category)
 ├─< external_ref (source, external_id e.g. google_place_id, licence)
 ├─< review (user_id, rating 1-5, text, visited_on) ─< review_dish (dish_id, rating)
 ├─< photo
 ├── place_score (score, weight_total, review_count, editorial_rank, computed_at)
 └─< dish_score >─ dish (score, weight_total, review_count, computed_at)
user ─< saved_list ─< saved_list_item >─ place
engagement_event (place, or dish + city; type; hour) → trending rollups
```

## Ingestion pipeline (Phase 1)

```
OSM / Foursquare extract ─► normalise & dedupe (name + geo distance + phone)
                         ─► match to google_place_id (Find Place, cheap ID-only field mask)
                         ─► assign area via PostGIS ST_Contains(suburb polygon)
                         ─► upsert place + external_ref(source, licence)
nightly: recompute place_score / dish_score (npm run scores:compute) / trending
content/lists/*.json (editorial lists, reviewed in PRs) ─► bundled at build time ─► editorial_rank
```

## Environments and secrets

- `.env.local` (never committed). `.env.example` documents the variables.
- Google API keys restricted by HTTP referrer / IP and API, **with budget alerts and quota caps**.
- This is a **public repo** for now (it goes private before monetisation work starts, decision 2): never commit
  keys, dumps of third-party data, or user data.
