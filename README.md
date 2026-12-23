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
| [docs/PLAN.md](docs/PLAN.md) | Vision, users, phased roadmap, metrics, risks |
| [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md) | ⚠️ What we may and may not do with Google/TripAdvisor/OSM data, plus the NZ legal checklist |
| [docs/RANKING.md](docs/RANKING.md) | Foodie Score, dish scores, trending, anti-gaming |
| [docs/MONETISATION.md](docs/MONETISATION.md) | Ad rules, revenue streams by phase, cost control |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Stack, URL structure, data model, ingestion pipeline |

## Tech

Next.js (App Router) · TypeScript · Tailwind · PostgreSQL + PostGIS · Drizzle ORM · Vitest · GitHub Actions

## Getting started

```bash
cp .env.example .env.local      # fill in values; never commit secrets (public repo)
docker compose up -d            # local Postgres + PostGIS
npm install
npm run db:generate && npm run db:migrate   # create tables from src/db/schema.ts
npm run dev                     # http://localhost:3000, try /nz/auckland
```

| Script | |
|---|---|
| `npm run dev` | Dev server |
| `npm test` | Unit tests (ranking maths) |
| `npm run lint` / `npm run typecheck` | Static checks |
| `npm run build` | Production build |
| `npm run db:studio` | Browse the DB |

## Project layout

```
docs/                     planning docs
src/app/                  routes: /, /[country], /[country]/[city]
src/components/AdSlot.tsx the only way to place an ad (enforces ad rules)
src/config/regions.ts     launch countries/cities
src/db/schema.ts          data model (places, dishes, reviews, lists, scores)
src/lib/ranking/          Foodie Score + trending maths (with tests)
```
