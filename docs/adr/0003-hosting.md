# 0003. Hosting: Cloudflare Workers via OpenNext, with Neon through Hyperdrive

- Status: accepted; amended in M1-01 (KV instead of R2, node-postgres instead of postgres.js). Spike passed
  except CPU time, which is over the Free plan's 10 ms; see the spike results. CPU profile and findings
  added 2026-12-31 (see "Worker CPU"), with an open choice for the owner; Netlify Free tried the same day
  (see "Netlify trial")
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
2. **Netlify Free**: Netlify says it fully supports Cache Components, and its website terms have no rule
   against ads or commercial use (we couldn't read its Self-Serve Subscription Agreement, so check it before
   relying on this).
   The free plan gives 300 credits a month. A production deploy costs 15 credits, bandwidth 20 credits
   per GB and compute 10 credits per GB-hour, so frequent deploys and a little traffic use it up quickly.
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
Free fallback. The profile, the whole-page caching that fits on Workers Free, and those options are in
"Worker CPU" below.

## Worker CPU (2026-12-30 and 31)

Workers Free allows 10 ms of CPU per request.

**Where the numbers come from:**

- Production and the PR preview: Workers analytics (GraphQL `workersInvocationsAdaptive`, script
  `foodie`, per minute, CPU quantiles in microseconds). One route per minute, about 50 seconds of back-to-back requests from
  one client.
- Locally: the built Worker on `wrangler dev` with DevTools CPU profiles over 20 warm sequential
  requests (local CPU runs about 1.5-2x production's).
- The production profiling API answered "No recent executions" even under load, so there is no
  production profile.

### Findings

- **Pages served whole from the incremental cache are cheap; PPR resumes are not.**
  - A page served whole from the incremental cache costs 3.5-5 ms in production.
  - Every route marked ◐ (partial prerender) in the build resumes its dynamic parts on every request. That
    costs 11-14 ms at p50 and 20 ms at p90 in production.
  - 10-15% of those requests ended `exceededResources`: killed at the limit after the 200 was sent, so the
    page is cut off.
- **Our code is not where the CPU goes.** In a local profile of a PPR resume (about 20-30 ms there):
  - about 30% Next's server
  - 15-30% React's RSC and HTML renderers
  - 10-15% the OpenNext adapter and cache
  - about 5% GC
  - about 1% our components

  Trimming what the dynamic parts render can't get a resume under 10 ms.
- **Search and `/api/suggest` also open a database connection on every request.** `pg`'s SCRAM-SHA-256 login
  took about 7 ms of the 16 ms suggest request locally. Whether the Worker-to-Hyperdrive login costs as
  much in production is not verified.
- **Two Workers bugs affect PPR resumes. Fixing them on Workers Free made things worse, so PR #66 leaves
  them alone:**
  - OpenNext 1.21.2 bundles the server without esbuild's `keepNames`. esbuild renames clashing functions,
    every resume fails React's component-name check, and React renders the dynamic parts in the browser
    instead (`$RX` in the HTML). So production dish, place and search pages have no `<h1>` or main
    content in their HTML, only in the RSC payload. That is worse for search engines than for visitors.
    Upstream fix: opennextjs/opennextjs-cloudflare#1541, unreleased.
  - Next inflates resume data allowing 500 MB, and Workers' zlib refuses more than 128 MiB, so resuming a
    shell for params not prerendered at build fails to parse its data. The fix is
    `experimental.maxPostponedStateSize: "10mb"`.
  - **What happened with both fixed** (a `postinstall` patch for `keepNames` plus the config), measured on
    the PR preview:
    - Resumes rendered their dynamic HTML on the server, which costs more CPU before Next's response cache
      settles.
    - That cache batches concurrent requests for the same page (key `/search` for every query) behind
      one shared promise. On Workers a promise can only settle in the request that created it. So a request
      killed at the limit leaves that promise pending, and every later resume of that page on the isolate
      throws (`scriptThrewException`). Locally a hung request did the same, with the error at
      `ResponseCache.get`.
    - Search: 177 killed and 114 thrown of about 440 requests, against 60 killed and none thrown in
      production. Dish: 4 of 6 requests returned only the bare shell.
    - Production, with neither fix, sends a complete page every time.
  - Both fixes are worth applying once resumes are off the 10 ms limit (option 1 or 2 below).
  - Locally, a build with neither fix hangs on every page render in `wrangler dev` (the same
    cross-request error). Production doesn't, so local runs can't check that setup.
- **OpenNext never upgrades a fallback shell to a full-page entry.** Next does that in the background for
  unlisted params, but OpenNext serves the shell itself and asks Next only to resume it. So only params
  listed in `generateStaticParams` can be served whole, and each listed page is a KV write on every deploy
  (PR previews too) and on every hourly revalidation. KV Free allows 1,000 writes a day, and the build now
  writes 53 entries.
- **On Workers, a shell must already hold the page's frame.** A resume fails React's name check (the
  `keepNames` bug above), so React renders each unfinished Suspense boundary in the browser from the RSC
  payload. If the shell itself is empty, there is no boundary to fill, and the page stays blank. This
  happens to a route whose whole page waits on a route param that `generateStaticParams` doesn't list.
  The first version of PR #66 had that bug: a city's pages from 3 on were blank (`/nz/auckland/page/[page]`
  had a 0-byte shell). Keep param reads inside a Suspense boundary, or give such pages a route whose
  shell is prerendered.

### What PR #66 changes

The home and city pages no longer read the query string. `src/proxy.ts` rewrites:

- `/?country=&city=` to `/home/<country>/<city>`;
- `?page=2` to `/<country>/<city>/page/2`;
- `?page=3` and later to `/<country>/<city>/page/later?page=N`.

Each live city's home, first page and page 2 are prerendered whole and revalidated hourly. Pages 3 and
later resume like production's city page: their shell (heading and breadcrumbs) is prerendered for each
city, and the page number is read at request time. The home's daily dish is picked in a `"use cache"`
function, so it changes within about an hour of local midnight. Picking a city, and moving between a
city's pages, do a full page load, because the client router reuses the prerendered page when only the
query string changes. Dish, place and search pages are unchanged.

| Route | Production before: p50 / p90 / p99 ms, killed | Local before → after | Preview after: p50 / p90 / p99 ms, killed |
|---|---|---|---|
| `/` | 14.2 / 22.3 / 47.4, 0 of 477 | 21.4 → 4.2 | 4.7 / 6.3 / 10.4, 0 of 399 |
| `/?country=nz&city=wellington` | 10.9 / 17.4 / 36.4, 58 of 424 | 18.2 → 4.7 | 4.7 / 6.6 / 10.5, 0 of 417 |
| `/nz/auckland` | 12.8 / 19.2 / 28.9, 50 of 476 | 24.9 → 4.3 | 5.9 / 8.2 / 10.9, 0 of 407 |
| `/nz/auckland?page=2` | 12.5 / 19.9 / 29.0, 43 of 409 | 22.7 → 5.6 | 5.8 / 8.5 / 12.2, 0 of 454 |
| `/nz/auckland/dish/ramen` | 11.9 / 19.6 / 36.8, 60 of 457 | 24.7 → 25.4 | 12.6 / 16.7 / 23.8, 0 of 425 |
| `/place/<slug>` | 12.6 / 19.5 / 27.9, 51 of 449 | 17.3 → 18.5 | 12.1 / 15.4 / 21.1, 0 of 430 |
| `/search?q=ramen&country=nz&city=auckland` | 13.2 / 21.2 / 53.1, 60 of 482 | 34.1 → 32.0 | 12.7 / 16.7 / 23.9, 1 of 445 |
| `/api/suggest?q=ram&...` | 8.4 / 17.4 / 55.3, 6 of 424 | 16.0 → 16.5 | 2.9 / 8.3 / 14.6, 2 of 439, then 303 500s (see below) |
| `/nz/auckland/lists` (already whole) | 4.9 / 8.9 / 17.9, 0 of 468 | 3.7 → 3.8 | 4.0 / 5.2 / 8.4, 0 of 400 |

"Killed" counts `exceededResources` invocations in that minute. Production before was version 10e3b01b
(2026-12-30, 10:42-11:09 UTC). Preview after was version 6d1e3bf6 (2026-12-31, 04:24-04:32 UTC). Each
row's quantiles are those of the minute's largest status bucket. The place row is a place not
prerendered at build.

The kill rate varies from day to day. Production measured right after the preview (04:34-04:36 UTC):
suggest 5.8 / 9.2 / 14.9, dish 10.2 / 14.7 / 19.8 and search 12.0 / 17.3 / 22.5, with none killed. So
dish, place and search on the preview are unchanged from production, as expected.

**A killed request can break a route for the rest of its isolate.** The preview's suggest minute had 2
requests killed, then 303 fast 500s that ran no queries (536 subrequests = 134 good answers × 4
queries). The suggest route and Next's response cache are the same as production's, so this is not
from this PR: it is the cross-request promise above, hit by a route handler. Production's own suggest
minute had no kills and no 500s. Kills already cut a page off; this turns one kill into minutes of
errors. Options 1 and 2 remove the kills.

Both local columns were measured on builds with the `keepNames` patch, because local builds without it
hang (see above). For home and city pages that doesn't matter: a page served whole doesn't resume. For
dish, place, search and suggest the preview column is the one to trust. After the fix for pages 3 and later (version c74300b6, 04:58-05:01 UTC): `/` 4.6 / 8.2 / 13.9,
`/nz/auckland` 5.9 / 7.9 / 11.1 and `?page=2` 6.0 / 9.1 / 11.8, none killed. `?page=3` resumes at
13.4 / 21.7 / 80.9 (first part of the minute), none killed, and shows its places in a browser.

### Where that leaves us: an open choice for the owner

Home and city pages are now under 10 ms. Dish, cuisine, suburb, place and search pages, and
`/api/suggest`, stay at 10-14 ms p50 in production, with up to one request in ten killed at the limit
(it varies by day), and one kill can break that route on its isolate for minutes.
Their main content also stays out of the HTML until the `keepNames` fix can ship. Getting them under
10 ms would need one of these:

1. **Workers Paid, US$5 a month.** No code change: the CPU limit becomes 30 s by default, billed past 30
   million CPU-ms a month (about 2.5 million of our resumes). It needs a card on file, which the owner has
   said no to.
2. **Netlify Free (option 2 above).** Netlify runs Next.js on Node functions, which have no 10 ms CPU limit,
   and says it supports Cache Components. Moving is config, not a rewrite. We tried it: pages are complete,
   but most requests that miss the edge cache are 300-550 ms slower from New Zealand, and the site pauses when the month's 300
   credits run out. See "Netlify trial" below.
3. **Prerender more on Workers Free.**
   - Popular dish and cuisine pages: their `?page` needs the same rewrite, and the list of pages to
     prerender comes from the database at build.
   - Every place page: about 8,000 pages, so not in KV, because of the 1,000 writes a day. It would need a
     read-only cache in Workers static assets (20,000 files per version on Free), with pages fresh only as of
     the last deploy, plus custom cache code.
   - Search and suggest stay dynamic either way.
4. **Accept it for now.** Pages over the limit get cut off for up to one visitor in ten while traffic is
   tiny, and search engines see dish and place pages without their content. Not acceptable once real
   traffic or crawlers arrive.

Options 1 and 2 also let the `keepNames` and `maxPostponedStateSize` fixes ship, because a resume
killed at 10 ms is what made them harmful.

Recommendation, after the Netlify trial: stay on Workers Free while this is only a preview (option 4), and
decide before M2-02 (production deploy). For launch, option 1: it removes the kills, keeps the speed below, and lets
the `keepNames` fix put the content back in the HTML (still to be tested without the 10 ms limit). If a card is
still ruled out by then, option 2.

## Netlify trial (2026-12-31)

Option 2 above, tried on a draft deploy of `main` at 6dba923 (branch `trial/netlify`, not merged), reading the
same Neon database. The app code needed no changes: a `netlify.toml` with `@netlify/plugin-nextjs`, and a
workflow that runs `netlify deploy`.

**What works.** Robots, sitemap, both OG images, unknown country, city and page (404), the 308s from old
query URLs, lists, new openings and near-you gave the same status, redirect target and content type as
Cloudflare. Search, a place page and city page 3 showed their content in a browser with no console errors.
Every page request returned 200.

**What is better than Cloudflare Free.** Dish, cuisine, suburb, place and search pages have their `<h1>` and
main content in the HTML (8 of 8 requests on each, and 6 of 6 places not opened before). On Cloudflare it was
0 of 8 and 0 of 6. There is no 10 ms CPU limit.

**What is worse: speed from New Zealand.** Median total time in ms, 8 sequential requests per row (6 for
places and near-you), from one computer in New Zealand:

| Request | Cloudflare | Netlify Free |
|---|---|---|
| Home, city pages 1 and 2 | 28-39 | 43-50 |
| City page 3 | 58 | 465 |
| Dish / cuisine / suburb, repeat | 39 / 55 / 45 | 387 / 377 / 395 |
| Place, repeat / not opened recently | 37 / 627 | 333 / 711 |
| Search, repeat / new query | 39 / 93 | 556 / 633 |
| `/api/suggest`, repeat / varied queries | 28 / 93 | 41 / 523 |
| `/api/nearby` | 274 | 643 |

- Pages Netlify serves from its edge cache are about as fast as Cloudflare's. Everything else goes to a
  function, which runs in Ohio by default. Choosing a region (Sydney) is documented for Pro and Enterprise only.
  The distance is the likely cause of the extra time (300-550 ms on most rows, about 85 ms on a place not
  opened recently); we didn't isolate it.
- The first request to a route was slow: home 3.5 s, search 1.7 s, suggest 1.8 s (Cloudflare 0.1-0.8 s). Two
  later requests to cached pages also took about 3 s.
- Suggestions at about 520 ms miss M1-05's target (p95 under 150 ms) by a wide margin.

**Credits.** 300 a month: a production deploy costs 15, so deploying `main` on every merge uses the whole month
in 20 merges (draft and branch deploys are free). Compute costs 10 per GB-hour, bandwidth 20 per GB and
requests 2 per 10,000. When credits run out, Netlify's docs say every project on the account is paused until
the next cycle, and Free can't buy more.

**Not measured:** the trial's own credit use, and sustained load.

**Result.** Netlify Free is a working way to launch without a card, but not a better host. It swaps cut-off pages
and missing HTML for slow search and a site that can be switched off mid-month.
