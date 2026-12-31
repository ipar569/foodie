# Decisions

The record of what has been agreed for Foodie, and what is still open. The full reasoning, options and
trade-offs for each decision are in the project specification doc. When a decision changes, update this
file and the docs it affects in the same commit.

## Agreed

| # | Decision | What we do | Agreed |
|---|---|---|---|
| 2 | Repo visibility | Make the GitHub repo private before monetisation work starts (M2) | 2026-12-23 |
| 3 | Launch city | Auckland first; Wellington and Christchurch added during M1 (M1-14), so all three are browsable at launch | 2026-12-27 |
| 4 | Place catalogue | OpenStreetMap as the base, with Foursquare OS Places open data (Apache 2.0) filling gaps (M1-15) | 2026-12-27 |
| 5 | Google ratings on place pages | No rating for now: a "View on Google Maps" link on each place page. A live rating needs a Google billing account (normally a card), which the owner won't add. If that changes, the plan is a live rating on tap, capped at the 1,000 free lookups a month | 2027-01-01 |
| 6 | Hosting | Cloudflare Workers via OpenNext, on the Free plan first and Workers Paid (US$5/month) if CPU or request limits bite. A spike opens M1-01; Netlify Free is the fallback if it fails ([ADR 0003](adr/0003-hosting.md)) | 2026-12-27 |
| 7 | Database | Neon Free (hosted Postgres + PostGIS), reached from Cloudflare through Hyperdrive ([ADR 0003](adr/0003-hosting.md)) | 2026-12-27 |
| 8 | Maps | MapLibre with OpenFreeMap tiles (free, no key); self-host an NZ PMTiles extract if the free service fails us ([ADR 0002](adr/0002-maps.md)) | 2026-12-24 |
| 11 | Analytics | Cloudflare Web Analytics: free, no cookies, in the account we already have | 2027-01-01 |
| 12 | Ad network | Google AdSense, applied for after launch: the site launches without ads | 2027-01-01 |
| 14 | Mobile | Installable web app (PWA). No native app for now | 2026-12-23 |
| 15 | Business structure | Register an NZ limited company before earning any revenue | 2026-12-23 |

## Direction set by the owner

These came from the owner directly rather than from the decisions table, and shape the open decisions below.

**Search-first home page (2026-12-23).** The home page is a search box first, with widgets underneath:
top places, best of a dish, near you, new openings, editorial lists, recently reviewed, category rankings,
trending, and recommendations. Each widget arrives in its milestone and links to a full, indexable page.
Which widgets show, and in what order, is configuration per city. See [PLAN.md](PLAN.md) and
[ARCHITECTURE.md](ARCHITECTURE.md).

**Free first, pay later (2026-12-23).** Everything runs on free tiers at launch. Google's Places API was the
one part allowed to cost money; since 2027-01-01 we launch without it (decision 5). Once traffic
and ad income arrive, swap parts for paid services one at a time to improve the experience, following the
upgrade rule in [MONETISATION.md](MONETISATION.md#cost-control-free-first-pay-later).

## Open

Each row shows the current recommendation; none of these is agreed yet.

| # | Decision | Current recommendation | Decide by |
|---|---|---|---|
| 1 | Brand name and domain | A distinctive name, with .co.nz and .com bought before launch ("Foodie" is too generic to trademark). The owner wants a broader food word (2027-01-01). Candidates stay out of this public repo until the domains are bought | M2 |
| 9 | Accounts and sign-in | Better Auth, running inside the app | M3 |
| 10 | Search | Postgres full-text and fuzzy search behind one search module; move to Typesense if suggestions get slow or miss | M1 |
| 13 | Review moderation | Publish, then screen automatically and via reports | M3 |

Milestones: M1 = browse-only MVP, M2 = public launch, M3 = community (accounts and reviews),
M4 = discovery (trending, recommendations, owner tools).
