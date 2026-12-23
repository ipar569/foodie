# Architecture

## Stack

| Layer | Choice | Why |
|---|---|---|
| Web app | **Next.js (App Router) + TypeScript** | Server rendering and ISR are essential for SEO ("best X in Y" pages); one codebase for UI and API |
| Styling | Tailwind CSS | Fast iteration, small CSS |
| Database | **PostgreSQL + PostGIS** (Supabase or Neon) | Geo queries ("near me", within suburb polygon), full-text search, JSONB, one database for everything early on |
| ORM | **Drizzle** | Type-safe, SQL-like, light; good PostGIS support via custom types |
| Auth (Phase 2) | Auth.js or Supabase Auth | Magic link + Google/Apple |
| Search | Postgres full-text + `pg_trgm` → Typesense/Meilisearch later | Start simple |
| Maps | Google Maps JS (wherever Google data is shown); MapLibre + OSM tiles for our own data | Licensing (see DATA_SOURCES.md) |
| Jobs | Cron (Vercel Cron / GitHub Actions) → queue (e.g. Inngest/Trigger.dev) later | Ingestion, score recompute, trending |
| Images | Cloudflare R2 / Supabase Storage + Next/Image | Cheap egress |
| Hosting | Vercel (+ Cloudflare DNS) | Zero-ops to start |
| Analytics | Plausible/Umami + Google Search Console | Privacy-friendly |
| CI | GitHub Actions: lint, typecheck, test, build | |

## URL structure (global-ready)

```
/                                   → picks the region from geo/IP, links to /nz
/nz                                 → country home: trending, new, best-of
/nz/auckland                        → city
/nz/auckland/ponsonby               → suburb
/nz/auckland/cuisine/japanese       → cuisine in city
/nz/auckland/dish/ramen             → best ramen in Auckland (dish ranking)
/place/<slug>-<shortid>             → place page (canonical, location-independent)
/list/<shortid>                     → shared user list
/u/<handle>                         → user profile
```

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
 └── place_score (score, weight_total, review_count, computed_at)
user ─< saved_list ─< saved_list_item >─ place
engagement_event (place/dish, type, ts) → trending rollups
```

## Ingestion pipeline (Phase 1)

```
OSM / Foursquare extract ─► normalise & dedupe (name + geo distance + phone)
                         ─► match to google_place_id (Find Place, cheap ID-only field mask)
                         ─► assign area via PostGIS ST_Contains(suburb polygon)
                         ─► upsert place + external_ref(source, licence)
nightly: recompute place_score / dish_score / trending
```

## Environments and secrets

- `.env.local` (never committed). `.env.example` documents the variables.
- Google API keys restricted by HTTP referrer / IP and API, **with budget alerts and quota caps**.
- This is a **public repo**: never commit keys, dumps of third-party data, or user data.
