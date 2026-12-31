# Implementation plan

How Foodie gets from today's code to each milestone: the work items in order, what each needs, and how we
know it is done. The product side (what and why) is in [PLAN.md](PLAN.md); decisions are in
[DECISIONS.md](DECISIONS.md).

Milestones (same as DECISIONS.md): **M1** browse-only MVP · **M2** public launch · **M3** community (accounts
and reviews) · **M4** discovery (trending, recommendations, owner tools). M1 and M2 together are Phase 1 in
PLAN.md, M3 is Phase 2, M4 is Phase 3.

## How we work through it

- Each work item below becomes one GitHub issue in its milestone, and one PR of about 400 lines or less.
  Bigger items are split when they are picked up.
- Branch `<type>/<issue>-<name>`, then PR → CI (`build-test`, `gitleaks`) → `/code-review` → squash-merge.
  See [standards.md](standards.md).
- Sizes, not dates: **S** about a day, **M** 2–3 days, **L** about a week of focused work.
- An item is done when its "Done when" holds, it has tests (unit for logic, integration for queries, E2E for
  user journeys), docs are updated, and it is merged to `main`.

## Where we are (2026-12-27)

| Area | State |
|---|---|
| Repo and workflow | Next.js 16 app; CI (lint, typecheck, unit and integration tests, build, then Playwright E2E), gitleaks, Dependabot, protected `main` |
| Data | Postgres + PostGIS in Docker; Drizzle schema for places, areas, dishes, reviews, lists, scores, engagement |
| Catalogue | From OpenStreetMap (M1-14): Auckland 5,678 places in 360 suburbs, Wellington (the four city councils) 1,117 in 162, Christchurch 1,222 in 107; all three live. Foursquare OS Places gap-fill (M1-15): `npm run fsq:import -- <city>` matches an export against OSM by name, distance, phone and website, adds the rest with `external_ref` source `foursquare`, licence Apache-2.0, and prints a report; not yet run on real data (needs the owner's Places Portal token) |
| Pages | Search-first home page (M1-12): location chip (city picker, "Near me" asks the browser and picks the nearest live city), search box, quick chips for the city's popular dishes and cuisines, then widgets in the order `src/config/home.ts` gives for the city (M1-13: top places, best of a dish rotating daily, near you, new openings, editorial lists), each with "See all" to a full page: the city page, the dish page, `/nz/auckland/new`, `/nz/auckland/lists` and `/nz/auckland/lists/<slug>`, and `/near` (asks the browser for the position, sent in a POST body to `/api/nearby` and rounded to about 100 m; `noindex`). The static shell holds a working search box, so search works before the widgets stream in. `/search` (M1-06): results with filters (city, cuisine, dish, suburb, open now), removable filter chips, paging and a list/map toggle; `noindex`. `/nz`; `/nz/auckland` and its suburb, cuisine and dish pages as paths (M1-11: `/nz/auckland/ponsonby`, `/nz/auckland/cuisine/japanese`, `/nz/auckland/dish/ramen`), each with its own title and description, facet chips linking between them, and ad slots. The old `?cuisine=` / `?dish=` URLs 308 to the new ones (`src/proxy.ts`). A suburb, cuisine or dish with no open places is `noindex` |
| Layout | Site header (logo, search box, Cities link) and footer (browse links, OSM attribution) on every page, a skip link, root 404 and error pages (M1-08). Colour tokens and type scale in `src/app/globals.css` and [design.md](design.md); text colours meet WCAG AA. An unknown country, a city that isn't live, or a path no route matches gets a real 404 from `src/proxy.ts`, which uses only static config. An unknown suburb, cuisine or dish needs the database, so its page sends the 404 page with `noindex` but a 200 status, for the same streaming reason as the place page |
| E2E | Playwright (M1-03) on a production build with the integration fixture (`foodie_e2e`): the home → city → place smoke test, the browse pages, 308s, 404s, sitemap, robots.txt and link-preview images (M1-11, M1-19), search (type a dish, Enter, filter by suburb, open a place; map, open now, removing filters) the home city picker (M1-06, M1-12), and the home widgets and their "See all" pages, with "Near you" given a position (M1-13), plus an axe WCAG A/AA check on the home, country, city, suburb, cuisine, dish, place, search, new openings, lists, list, near and 404 pages, at desktop and phone sizes. Runs as the `e2e` CI job after `build-test`; traces uploaded on failure |
| Ranking | Foodie Score maths in `src/lib/ranking/score.ts` with tests; nothing computes or stores scores yet |
| Search | `src/lib/search` (M1-04): accent-free full-text and trigram search over places, dishes, cuisines and suburbs. Suggestions (M1-05): `GET /api/suggest` and the `SearchBox` combobox in the site header, p95 about 60 ms on seeded Auckland. Results page `/search` (M1-06) on the same `search()`, with an "open now" filter checked in SQL against the stored weekly hours (agrees with the place page's logic; dropped with a note on public holidays) |
| Hours | `src/lib/hours` (M1-07): OSM `opening_hours` parsed for the common cases (1,454 of 1,461 Auckland values) into `place.hours` with source and licence; "open now" in the city's time zone; NZ public holidays (with Auckland Anniversary and Matariki) say "check with the venue". Shown on the place page (M1-10) and used by the search page's "open now" filter (M1-06) |
| Map | `src/components/PlaceMap.tsx` (M1-09): MapLibre with OpenFreeMap tiles (style URL in `src/config/map.ts`), markers for our own places only, tile attribution kept. Loads on "Show map", so first load and LCP are unchanged. On the city and place pages; the search page has a list/map toggle on the same map (M1-06) |
| Place page | `/place/<slug>-<shortid>` (M1-10): name, address, phone, website, hours with "open now" (worked out in the browser), cuisines and dishes linking to the city lists, map, a "View on Google Maps" link (M2-04: a plain search URL built from our own name and address, no key or API call), Foodie Score once reviews exist, and open places within 2 km. schema.org structured data from `src/lib/place` passes Google's Rich Results Test. One canonical URL: an old slug redirects. With Cache Components the response has started streaming by then, so that redirect is a meta refresh and an unknown place is a 200 with `noindex` (a proxy check could make them a 308 and a 404 later). City list items link here |
| SEO | M1-19: every page sets title, description, canonical URL and link preview through `pageMetadata` in `src/lib/seo.ts`; visible breadcrumbs with schema.org `BreadcrumbList` on the country, city, browse and place pages; `/robots.txt` (disallows `/search`, `/near` and `/api/`); `/sitemap.xml` is an index of `/sitemaps/pages.xml` (home, countries, live cities, editorial lists, suburbs, cuisines and dishes with open places) and `/sitemaps/places-<n>.xml` (10,000 places each, closed places left out, which are `noindex`); OG images for the site and each place. Metadata streams into the body for browsers; Googlebot reads it there, so Lighthouse's "no meta description" on streamed pages is expected |
| Engagement | M2-09: place and dish page views, and shares from the place page's Share button, recorded for trending (M4-01) without anything about the visitor. The browser batches them to `POST /api/events` (`src/lib/engagement`). Saves arrive with saved lists (M3-07) |
| Hosting | Preview on Cloudflare Workers (M1-01): https://foodie.ipar569.workers.dev, deployed from `main`; hosting for launch is still open ([ADR 0003](adr/0003-hosting.md)) |

## Decisions each milestone needs

Work waits on these. The recommendation in DECISIONS.md is assumed unless the owner says otherwise.
Decisions 3, 4, 6 and 7 were agreed on 2026-12-27, 8 on 2026-12-24, and 5, 11 and 12 on 2027-01-01.

| Decision | Needed for | Needed before |
|---|---|---|
| 6 Hosting, 7 Database | M1-01 hosted preview | **start of M1** (proposed: earlier than the M2 in DECISIONS.md, so we deploy in week one as the foundation's deployment standard asks) |
| 3 Launch city | M1-14 more cities | mid M1 |
| 4 Place catalogue | M1-15 Foursquare gap-fill | mid M1 |
| 10 Search | M1-04 search module | early M1 |
| 1 Brand and domain | M2-02 custom domain, M2-07 legal pages | start of M2 |
| 2 Repo private | M2-05 ads | before monetisation work (see the note below) |
| 5 Google ratings | M2-04 Google Maps link | start of M2 |
| 11 Analytics | M2-06 | start of M2 |
| 12 Ad network | M2-05 | after launch |
| 15 NZ company | M2-05 going live with ads | before any revenue |
| 9 Accounts | M3-01 | start of M3 |
| 13 Moderation | M3-05 | start of M3 |

**Note on decision 2.** On GitHub Free, branch rulesets are enforced only on public repos, and private repos
get 2,000 Actions minutes a month. Making the repo private turns off the `main` protection unless the account
moves to GitHub Pro (about US$4/month). Decide which before the switch.

## M1: browse-only MVP

Goal: Auckland, Wellington and Christchurch browsable on a hosted preview, with search-first home, place,
suburb, cuisine and dish pages. No accounts, no ads served, no Google data.

### Setup

| # | Item | Size | Done when | Depends on |
|---|---|---|---|---|
| M1-01 | **Hosted preview.** Neon project with PostGIS and pg_trgm; Cloudflare Workers via OpenNext deploying `main` from GitHub Actions, with a preview for each PR; Workers KV incremental cache (R2 needs a card on file); Hyperdrive to Neon; migrations run from CI with the database URL as a secret. First, the spike in [ADR 0003](adr/0003-hosting.md): `"use cache"`, `proxy.ts` 308s and 404s, sitemap and OG images, Neon through Hyperdrive, and CPU time per request against the Free plan's 10 ms. If it fails, fall back to Netlify Free. | M | A merged PR is live on the preview URL within minutes, reading Neon | decisions 6, 7 |
| M1-02 | **Integration tests.** Vitest project that runs against Postgres + PostGIS (a service container in CI, Docker locally) with a small fixture seed | S | `npm run test:int` passes locally and in CI; first query test for `listCityPlaces` | |
| M1-03 | **E2E tests.** Playwright with an `e2e` CI job (the foundation template, adapted for npm) | S | One smoke test (home → city → place) runs on every PR; traces uploaded on failure | M1-02 |

### Search

| # | Item | Size | Done when | Depends on |
|---|---|---|---|---|
| M1-04 | **Search module** `src/lib/search`: a migration adding full-text (`tsvector`) and trigram indexes for places, dishes, cuisines and suburbs; one `suggest(query, city)` returning grouped results; one `search(query, filters)` | M | Integration tests cover typos ("ramne"), partial words and macrons ("Māngere" / "Mangere"); pages import only this module | M1-02, decision 10 |
| M1-05 | **Suggestions** route handler and search box client component (debounced, keyboard navigable, grouped results) | M | p95 under 150 ms on the seeded data, measured in an integration test; works with keyboard only | M1-04 |
| M1-06 | **`/search` results page** with filters (cuisine, dish, suburb, open now) and a list/map toggle; `noindex` | M | E2E: type a dish, press Enter, filter by suburb, open a place | M1-05, M1-07, M1-09 |
| M1-07 | **Opening hours** from OSM `opening_hours` (ODbL, attributed), parsed for the common cases and stored in `place.hours` with their source; "open now" uses the city's time zone. Check the licence before adding a parser library; otherwise write a small one | M | Unit tests for common patterns, public holidays shown as "check with the venue" | |

### Pages

| # | Item | Size | Done when | Depends on |
|---|---|---|---|---|
| M1-08 | **Layout and design basics**: header with the search box, footer with data attribution (OSM ©), 404 and error pages, responsive grid, colour and type scale | M | Lighthouse accessibility ≥ 95 on home, city and place pages | |
| M1-09 | **Map component**: MapLibre with OpenFreeMap tiles, loaded only when shown, markers for our own places | S | Map renders on the place and search pages without slowing first load (LCP unchanged) | decision 8 (agreed, [ADR 0002](adr/0002-maps.md)) |
| M1-10 | **Place page** `/place/<slug>-<shortid>`: name, address, hours, cuisine, dishes, price, map, nearby places; `Restaurant` structured data; canonical URL | M | E2E opens a place from search; Google's Rich Results Test passes | M1-07, M1-09 |
| M1-11 | **Browse routes as paths** for SEO: suburb `/nz/auckland/ponsonby`, cuisine `/nz/auckland/cuisine/japanese`, dish `/nz/auckland/dish/ramen`; today's query-parameter filters redirect to them | M | Old URLs return 308 to the new ones; each page has its own title and description | |
| M1-12 | **Home page, search first**: search box, location chip (city picker, "Near me" with permission), quick chips for popular dishes and cuisines, and a widget slot list read from per-city config | M | Search works before widgets load (they stream in); config change reorders widgets without code changes | M1-05 |
| M1-13 | **Phase 1 widgets**: top places, best of a dish (rotating), near you, new openings, editorial lists; each with "See all" | M | Each widget has a full page behind "See all"; cached per city for an hour | M1-12, M1-16, M1-17 |

### Data and ranking

| # | Item | Size | Done when | Depends on |
|---|---|---|---|---|
| M1-14 | **More cities**: Wellington and Christchurch in the OSM region config, fetched and seeded; marked live in `src/config/regions.ts` | S | Both cities browsable with suburbs assigned | decision 3 |
| M1-15 | **Foursquare open data gap-fill**: import, match against OSM by name and distance, keep source and licence in `external_ref` | M | Match rules unit-tested; a report of added, matched and skipped places per city | decision 4 |
| M1-16 | **Score job** `npm run scores:compute`: writes `place_score` and a new `dish_score` from reviews (empty until M3) plus editorial picks; lists sort by score, then editorial rank, then data completeness | M | Re-runnable; integration test with fixture reviews matches `score.ts` | M1-02 |
| M1-17 | **Editorial lists** as reviewed files in the repo (`content/lists/*.json`: title, city, places, blurb), loaded at build time | S | Two Auckland lists live; a bad place ID fails CI | |
| M1-18 | **"New openings" source**: places first seen after the initial import (OSM has few opening dates); `opened_on` set when known | S | The widget is empty, not wrong, right after a fresh seed | |

### SEO and quality

| # | Item | Size | Done when | Depends on |
|---|---|---|---|---|
| M1-19 | **SEO basics**: metadata on every page, chunked `sitemap.xml`, `robots.txt`, OG images, breadcrumbs with structured data | M | Sitemap lists every place, suburb, cuisine and dish page; `/search` excluded | M1-10, M1-11 |

**M1 exit:** three cities on the hosted preview; E2E covers search → place and city → suburb → dish;
suggestions under 150 ms; Lighthouse ≥ 95 for accessibility. The performance target (Lighthouse ≥ 90) moved to
M2 with M1-20 on 2026-12-31: hosting for launch isn't settled, and it would change the scores. Performance
hasn't been measured yet.

**Known gap:** until reviews arrive in M3, rankings rest on editorial picks and data completeness, so "top
places" is thin. Editorial lists carry the launch; this is the cold-start risk in PLAN.md.

## M2: public launch

Goal: live on our own domain, indexed by Google, still within free tiers.

| # | Item | Size | Done when | Depends on |
|---|---|---|---|---|
| M2-01 | **Production database**: separate Neon branch or project for production; migrations from CI on merge; restore tested once | S | Restore from a backup tested and written down | M1-01 |
| M2-02 | **Production deploy and domain**: deploy on merge to `main`; custom domain via Cloudflare DNS; one-click rollback written down; no ad placeholders on the public site | S | Site served on the domain over HTTPS; a rollback rehearsed | decision 1 |
| M2-03 | **Scheduled jobs** (GitHub Actions cron): weekly catalogue refresh, nightly score recompute, against production | S | Jobs run on schedule, alert on failure, and are safe to re-run | M1-15, M1-16 |
| M2-04 | **"View on Google Maps" link** on each place page (decision 5): a plain link that needs no key or billing account; the live rating on tap waits until a Google billing account is acceptable | S | The link opens Google Maps at the place; no Google API is called | decision 5 |
| M2-06 | **Analytics and Search Console**: Cloudflare Web Analytics, Search Console verified, sitemap submitted | S | Visits and indexed pages visible | decision 11 |
| M2-07 | **Legal and trust pages**: privacy policy (Privacy Act 2020), terms, data sources and attribution (OSM, Foursquare, Google), contact and takedown | S | Owner has reviewed the wording; linked from the footer | decision 1 |
| M2-08 | **Monitoring**: Sentry free for errors, UptimeRobot for uptime, budget alerts on every account with a card | S | A test error and a test outage both reach the owner | |
| M2-09 | **Engagement events**: record views, saves and shares without personal data (no IP stored), batched writes | S | Events stored; nothing identifies a person. Starting now gives M4 trending months of history | |
| M1-20 | **Performance budget** in CI (Lighthouse CI on the PR preview), moved from M1. Warn first; fail PRs once scores prove steady | S | PR fails if home or place page performance drops below 90 | M2-02 |

**M2 exit:** the foundation's "before real customers" checklist passes (commercial-use tier, nothing that
sleeps or expires, restore tested, budget and error alerts, custom domain). The site launches without ads.

## M3: community

Goal: people can sign in, review places and dishes, and save and share lists; the Foodie Score uses their reviews.

| # | Item | Size | Done when | Depends on |
|---|---|---|---|---|
| M3-01 | **Accounts**: Better Auth in the app; email magic link (Resend Free) and Google sign-in; Apple later (needs the paid Apple Developer Program); reconcile with the existing `app_user` table | M | Sign in, sign out and session expiry covered by E2E; sign-in rate-limited | decision 9 |
| M3-02 | **Profiles and privacy**: `/u/<handle>`, settings, account deletion and data export | M | Deleting an account removes or anonymises everything it wrote | M3-01 |
| M3-03 | **Place reviews**: one per user per place (editable), 1–5 with the labels in RANKING.md, text, visit date; Zod validation; rate limits | M | Review appears on the place page; limits tested | M3-01 |
| M3-04 | **Dish reviews and photos**: rate dishes you had; photo upload to R2 with signed URLs, resized, location data stripped | M | Photo EXIF location never stored; upload size and type limits enforced | M3-03 |
| M3-05 | **Moderation**: publish, then screen with keyword rules; report button; admin queue; takedown process from M2-07 | M | A reported review can be hidden in under a minute | decision 13 |
| M3-06 | **Live Foodie Score**: reviewer weights (review count, account age, rating variance), "Not enough reviews yet" threshold, confidence indicator | S | Score job uses real reviews; anti-gaming rules from RANKING.md covered by tests | M1-16, M3-03 |
| M3-07 | **Saved lists**: private, unlisted and public; share links `/list/<shortid>` with OG preview images | M | Shared link renders a preview in messaging apps | M3-01 |
| M3-08 | **Widgets**: recently reviewed, category rankings | S | Both on the home page via config | M3-03 |
| M3-09 | **Anti-gaming v1**: burst detection, clusters of new accounts on one place, owner and staff cannot review a claimed place | M | Weekly report of flagged places | M3-06 |
| M2-05 | **Ads**, moved from M2 because the site launches without them (decision 12): apply once the domain has some traffic; AdSense in `AdSlot` (one in-feed slot per list page, a desktop sidebar slot, nothing above the search box); `ads.txt`; a Google-certified consent message for EEA, UK and Swiss visitors (Google's free one) | M | Layout does not shift when ads load (CLS < 0.1); ads labelled | decisions 2, 12, 15 |

**M3 exit:** a review flows from sign-in to the place page and into the next score run; moderation and account
deletion work end to end.

## M4: discovery

| # | Item | Size | Done when | Depends on |
|---|---|---|---|---|
| M4-01 | **Trending** job (formula in RANKING.md), trending widget and pages | M | Only places and dishes above the minimum volume qualify | M2-09 |
| M4-02 | **Recommendations v1**: "because you liked X", from ratings and saves (item-to-item), falling back to popular nearby | M | Recommended-for-you widget for signed-in users; click-through tracked | M3-03, M3-07 |
| M4-03 | **Follow** reviewers and lists, with a simple feed | M | Following shows new reviews and list changes | M3-01 |
| M4-04 | **Claim your listing**: owner verification, verified badge, menu upload, replies to reviews | L | A verified owner can edit hours and reply; cannot review their own place | M3-01 |

**Later (Phase 4):** installable web app (PWA, decision 14), a second country (Australia), business tools.

## Owner tasks (not code)

| When | Task |
|---|---|
| Start of M1 | Decide 10 (or accept the recommendation); create Neon and Cloudflare accounts and add their tokens as GitHub Actions secrets (M1-01) |
| During M1 | Create a Foursquare Places Portal account for the OS Places access token (M1-15); write the first editorial lists |
| Before M2 | Choose the brand and buy the domain (decision 1); trademark check |
| During M2 | Review the legal pages |
| Before ads (M2-05) | Register the NZ company (decision 15); decide on GitHub Pro before making the repo private; apply for AdSense (approval can take weeks) |
| Before M3 | Decide 9 and 13; write the review content policy |

See also: [PLAN.md](PLAN.md) · [DECISIONS.md](DECISIONS.md) · [ARCHITECTURE.md](ARCHITECTURE.md) ·
[standards.md](standards.md)
