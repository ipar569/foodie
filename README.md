# Foodie 🍜

**Find the best food, dish by dish.** Trusted, credibility-weighted rankings of places *and dishes* in your area,
in the spirit of Japan's Tabelog. Launching as **Foodie NZ** (Auckland first), built to expand to other countries.

- Browse by area → cuisine → **dish** ("best laksa in Wellington")
- The **Foodie Score**: Bayesian, reviewer-credibility-weighted ranking, not a raw star average
- New openings, trending places, trending dishes
- Coming next: your own reviews (1 *Worst place ever* → 5 *Best place on earth*), saved and shareable lists, personal recommendations
- Ads that respect you: native, labelled, never pop-ups or interstitials

## Docs

| Doc | What's in it |
|---|---|
| [docs/DECISIONS.md](docs/DECISIONS.md) | Agreed and open decisions |
| [docs/IMPLEMENTATION.md](docs/IMPLEMENTATION.md) | Work items by milestone, dependencies, owner tasks |
| [docs/PLAN.md](docs/PLAN.md) | Vision, users, search-first home page, phased roadmap, metrics, risks |
| [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md) | ⚠️ What we may and may not do with Google/TripAdvisor/OSM data, plus the NZ legal checklist |
| [docs/RANKING.md](docs/RANKING.md) | Foodie Score, dish scores, trending, anti-gaming |
| [docs/MONETISATION.md](docs/MONETISATION.md) | Ad rules, revenue streams by phase, free-first cost control and upgrade rule |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Stack, URL structure, data model, ingestion pipeline |

## Tech

Next.js (App Router) · TypeScript · Tailwind · PostgreSQL + PostGIS · Drizzle ORM · Vitest · GitHub Actions · Cloudflare Workers (OpenNext) · Neon

## Getting started

```bash
cp .env.example .env.local      # fill in values; never commit secrets (public repo)
docker compose up -d            # local Postgres + PostGIS
npm install
npm run db:migrate              # create tables (migrations in drizzle/)
npm run osm:fetch               # download Auckland food places from OpenStreetMap -> data/osm/
npm run db:seed                 # load them (~5,700 places, 360 suburbs); safe to re-run
# optional: Wellington and Christchurch the same way
#   npm run osm:fetch -- wellington && npm run db:seed -- wellington
npm run dev                     # http://localhost:3000, try /nz/auckland/dish/ramen
```

After changing `src/db/schema.ts`, run `npm run db:generate` to create a new migration.

| Script | |
|---|---|
| `npm run dev` | Dev server |
| `npm test` | Unit tests (`*.test.ts`, no database) |
| `npm run test:int` | Integration tests (`*.int.test.ts`) against a throwaway `foodie_test` database on the docker compose Postgres; set `TEST_DATABASE_URL` to use another `*_test` database |
| `npm run test:e2e` | E2E tests (Playwright, `e2e/*.spec.ts`): rebuilds a throwaway `foodie_e2e` database from the fixture, builds the app and runs it on port 3200, then tests desktop and phone sizes, including an axe accessibility check per page. First time: `npx playwright install chromium` |
| `npm run lint` / `npm run typecheck` | Static checks |
| `npm run build` | Production build |
| `npm run osm:fetch` / `npm run db:seed` | Refresh place data from OpenStreetMap; add a city slug (`-- wellington`) for another city. A city's first seed is its baseline; places that appear in later seeds feed "New openings" |
| `npm run fsq:import -- <city>` | Fill gaps from Foursquare OS Places after the OSM seed: `--sql` prints the DuckDB export query, then the import prints matched, added and skipped counts (docs/DATA_SOURCES.md) |
| `npm run scores:compute` | Recompute `place_score` and `dish_score` from reviews and editorial picks; safe to re-run (docs/RANKING.md) |
| `npm run lists:check` | Check the editorial lists in `content/lists/` against the database: fails if a pick is missing, closed or in another city |
| `npm run db:studio` | Browse the DB |
| `npm run cf:build` / `npm run cf:preview` | Build the Cloudflare Worker with OpenNext and run it locally on Wrangler (reads the docker compose database through the Hyperdrive binding's local connection string) |

## Hosted preview

`main` deploys to https://foodie.ipar569.workers.dev and each pull request uploads a version at
`https://pr-<N>-foodie.ipar569.workers.dev` (`.github/workflows/deploy.yml`): Cloudflare Workers via OpenNext,
reading Neon through Hyperdrive, with the page cache in Workers KV ([ADR 0003](docs/adr/0003-hosting.md)).
Deploys on `main` run `npm run db:migrate` against Neon first. The preview tells search engines to stay
away (`SITE_NOINDEX=1`) until launch.

## Project layout

```
docs/                     planning docs
src/app/                  routes: /, /search, /near, /[country], /[country]/[city] (+ /new, /lists), /place
src/components/AdSlot.tsx the only way to place an ad (enforces ad rules)
src/config/regions.ts     launch countries/cities
src/config/home.ts        home page widgets per city, in order
src/db/schema.ts          data model (places, dishes, reviews, lists, scores)
src/lib/ranking/          Foodie Score + trending maths (with tests)
src/lib/osm/              OpenStreetMap -> places/cuisines/dishes/suburbs (with tests)
src/lib/hours/            opening hours parser, open now, public holidays
src/lib/map/              map helpers (the map itself: src/components/PlaceMap.tsx)
src/lib/place/            place page text and schema.org structured data
src/lib/queries/          cached DB queries for pages
src/lib/search/           search and suggestions; GET /api/suggest serves the search box
scripts/                  osm:fetch, db:seed, fsq:import and other data jobs
test/integration/         integration test setup, fixture data and a synthetic Auckland-sized city for performance tests
test/reset-db.ts          recreates a throwaway test database (integration and E2E)
e2e/                      Playwright E2E tests
drizzle/                  SQL migrations
```

## Contributing

Every change goes through a PR to `main`. CI (`build-test`, `gitleaks`) must pass and `/code-review` must be run before a squash merge. The steps are in [AGENTS.md](AGENTS.md#review-and-merge-every-pr); the rules are in [docs/standards.md](docs/standards.md) and decisions in [docs/adr/](docs/adr/).

Place data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL.
