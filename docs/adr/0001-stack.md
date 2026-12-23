# 0001. Stack: Next.js, Drizzle and Postgres with PostGIS

- Status: accepted
- Date: 2026-12-23

## Context

Foodie ranks food places by dish, category and area. Pages must be fast and
indexable by search engines, queries are geographic (near me, by suburb), and
the project starts on free tiers (see `docs/MONETISATION.md`).

## Options considered

1. **Next.js + Drizzle + Postgres/PostGIS**: server rendering for SEO, one
   TypeScript codebase, real geographic queries and trigram search in the database.
   Needs a hosted Postgres with PostGIS.
2. **Next.js + Supabase**: auth and storage included, but more lock-in and the
   free project pauses after a week without traffic.
3. **Astro static site**: simplest hosting, but no server features for search,
   reviews and lists.

## Decision

We chose option 1. Details: Next.js 16 App Router (React 19, Tailwind 4),
Drizzle ORM with drizzle-kit migrations, Postgres 17 + PostGIS + pg_trgm
(Docker locally), Vitest for unit tests.

One deviation from the project-foundation Node template: **npm instead of pnpm**.
The project was created with npm and CI already caches the npm lockfile;
switching brings no benefit at this size.

Hosting, database provider and auth are tracked as open decisions in
`docs/DECISIONS.md`.

## Consequences

- Geographic and text search stay in SQL, so the database host must support PostGIS.
- Pages read through `src/lib/queries`, which keeps a later database move contained.
- Revisit if the free hosting tier cannot run the app, or if a managed backend
  would remove more work than it adds.
