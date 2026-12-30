# 0003. Hosting: Cloudflare Workers via OpenNext, with Neon through Hyperdrive

- Status: accepted; amended in M1-01 (KV instead of R2, node-postgres instead of postgres.js). Spike passed
  except CPU time, which is over the Free plan's 10 ms; see the spike results
- Date: 2026-12-27

## Context

M1-01 needs a hosted preview of `main` and of each PR. Constraints:

- Free first (see `docs/MONETISATION.md`), and the site will carry ads, so the free plan must allow
  commercial use.
- The app uses Next.js 16 features that not every host supports: `cacheComponents` with `"use cache"`,
  `proxy.ts` (Node runtime) for 308s and real 404s, route handlers, and `next/og` link-preview images.
- The database is Postgres + PostGIS on Neon's free plan (decision 7). Neon gave us Postgres 18 and
  PostGIS 3.6, so CI tests on `postgis/postgis:18-3.6` (local docker compose stays on 17 until the next reseed).

Facts below were read from the vendors' pages on 2026-12-27.

## Options considered

1. **Cloudflare Workers via OpenNext (`@opennextjs/cloudflare`)**: supports all Next.js 16 minor and patch
   versions, including PPR, ISR and `"use cache"`. Node middleware (`proxy.ts`) has been "experimental"
   since adapter 1.20.3. Workers Free gives 100,000 requests a day and 10 ms of CPU per request. Workers
   Paid costs US$5 a month and includes 10 million requests and 30 million CPU-milliseconds. The pricing
   page says nothing either way about commercial use. The adapter docs say Windows support is "not
   guaranteed" and recommend WSL.
2. **Netlify Free**: Netlify says it fully supports Cache Components, and its terms allow commercial use.
   The free plan gives 300 credits a month. A production deploy costs 15 credits, bandwidth 20 credits
   per GB and compute 3 credits per GB-hour, so frequent deploys and a little traffic use it up quickly.
   Personal is US$9 a month.
3. **Vercel**: the best Next.js support, but Hobby has historically been non-commercial only, so a site
   with ads would need Pro at US$20 a month from launch.

## Decision

The owner chose option 1 on 2026-12-27.

- Build with `@opennextjs/cloudflare` and deploy with Wrangler from GitHub Actions (Linux), not from Windows.
- Incremental cache for `"use cache"` and ISR in **Workers KV**. OpenNext prefers R2, because KV is
  eventually consistent, but turning R2 on needs a card on file, which the owner won't add. KV's
  eventual consistency only matters when an entry is rewritten; ours expire through `cacheLife`, so a
  stale read lasts seconds at most. KV Free allows 100,000 reads and 1,000 writes a day. Move to R2
  if the write limit bites or when photos bring R2 in anyway. Add the Durable Object queue only if we use time-based revalidation, and a tag cache
  (D1 or Durable Objects) only if we call `revalidateTag` or `revalidatePath`. Today the app does neither:
  cached data expires through `cacheLife`. Leave cache interception off, since OpenNext says it doesn't
  work with PPR.
- Reach Neon through **Hyperdrive** (on the Free plan, 100,000 queries a day) over TCP with the
  `nodejs_compat` flag. Give Hyperdrive Neon's direct (unpooled) connection string. The app uses
  **node-postgres (`pg`)**, not postgres.js: Cloudflare's docs say Drizzle with postgres.js over Hyperdrive
  "is not currently supported" and recommend node-postgres. On Workers, `src/db/index.ts` makes one client
  per request (Workers can't share I/O across requests); Hyperdrive does the pooling.
- Start on Workers Free. Move to Workers Paid (US$5 a month) if the spike or real traffic shows pages going
  over 10 ms of CPU, or over 100,000 requests a day.

**M1-01 starts with a spike** that deploys this app as it is and checks:

1. The build succeeds, and city, browse, place and search pages render with `"use cache"` working (the cache fills,
   a second request is served from the cache).
2. `proxy.ts` gives the 308s and real 404s that `e2e/layout.spec.ts` and `e2e/browse.spec.ts` expect.
3. `/sitemap.xml`, `/robots.txt` and both `opengraph-image` routes work.
4. Pages read Neon through Hyperdrive, with PostGIS and `pg_trgm` queries working.
5. CPU time per request on the busiest pages, to see whether Workers Free is enough.

## Consequences

- No hosting bill at first, and US$5 a month at most until traffic is large. R2 for photos and Cloudflare
  DNS sit on the same account.
- Risks: `proxy.ts` support is experimental, and 10 ms of CPU per request is tight for server rendering.
  We also haven't found a statement that the Free plan allows ads; check Cloudflare's terms before ads go
  live (M2-05), and use Workers Paid if they don't.
  **Fallback:** if the spike fails on a point we can't work around, use Netlify Free (option 2), whose
  docs claim full Cache Components support, and record that in a new ADR. The app code stays plain
  Next.js, so a move costs config, not a rewrite.
- Hyperdrive adds a hop between the app and Neon. Its query cache must not hide changes we expect to see
  at once (for example after `npm run scores:compute`); turn caching off for those queries if it does.
- Revisit when the upgrade rule in `docs/MONETISATION.md` applies, or if OpenNext falls behind a Next.js
  release we need.

## Spike results (M1-01)

Run on 2026-12-27 with `@opennextjs/cloudflare` 1.21.2, Wrangler 4.177.0 and Next.js 16.5.3.

Locally (`npm run cf:build` on Windows, then `npm run cf:preview`, which runs the built Worker on Wrangler
against the docker compose database through Hyperdrive's local connection string):

1. **Pass.** The build succeeds, with two warnings: Node middleware is experimental, and Cache Components
   are "not fully supported on Cloudflare yet". Home, city, cuisine, dish, place, search, new openings,
   lists and near pages return 200 with the right content. KV fills with `.composable` (`"use cache"`)
   and `.cache` (prerendered page) entries.
2. **Pass.** `?cuisine=japanese` and `?dish=ramen&page=3` 308 to the path URLs; an unknown country, an
   unknown city and an unknown list return 404 with the not-found page.
3. **Pass.** `/robots.txt`, `/sitemap.xml`, `/sitemaps/pages.xml`, the site and place OG images return 200.
4. **Pass locally** through the Hyperdrive binding: `POST /api/nearby` (PostGIS distance) and
   `/api/suggest` (`pg_trgm`) return results. To confirm against Neon on the deployed preview.
5. **To measure** on the deployed preview from Workers observability.

On the deployed preview (https://foodie.ipar569.workers.dev, built in GitHub Actions from Neon's data):

- Checks 1 to 3 hold as above. Repeat requests show the cache: the Japanese cuisine page took 0.91 s
  the first time and 0.11 s after.
- **Check 4: pass**, after #64. The first deploy returned 503 from the suggest and nearby APIs and 404
  from browse pages, because `hasDatabase()` only looked at `DATABASE_URL`, which the Worker doesn't
  have (the local preview hid it because the OpenNext build bundles `.env.local`). With the fix,
  `/api/suggest` (`pg_trgm`) and `/api/nearby` (PostGIS) answer from Neon through Hyperdrive at request
  time, for Auckland and Wellington.
- **Check 5: over the Free limit.** From Workers analytics (`workersInvocationsAdaptive`), 36 warm
  requests across home, city, cuisine, dish, place, search, robots and both APIs: CPU time p25 8 ms,
  p50 16 ms, p90 28 ms, p99 33 ms, no errors. Requests just after a deploy (cold) ran p50 25 to 48 ms
  and up to 300 ms. Cloudflare's docs say an isolate tolerates going over now and then, but a Worker
  that goes over consistently is cut off with error 1102.
- PR previews work: #64 was checked at `pr-64-foodie.ipar569.workers.dev` before merging.

**Outcome.** The stack works on Cloudflare, so we keep it for the preview, where traffic is a handful of
requests. CPU time is the open question for launch: the plan above was Workers Paid (US$5 a month,
30 s of CPU), but that needs a card on file, which the owner won't add. Decide before M2-02 (production
deploy) between cutting CPU time (profile the render; cache whole pages), Workers Paid, or the Netlify
Free fallback.
