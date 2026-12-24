# Decisions

The record of what has been agreed for Foodie, and what is still open. The full reasoning, options and
trade-offs for each decision are in the project specification doc. When a decision changes, update this
file and the docs it affects in the same commit.

## Agreed

| # | Decision | What we do | Agreed |
|---|---|---|---|
| 2 | Repo visibility | Make the GitHub repo private before monetisation work starts (M2) | 2026-12-23 |
| 8 | Maps | MapLibre with OpenFreeMap tiles (free, no key); self-host an NZ PMTiles extract if the free service fails us ([ADR 0002](adr/0002-maps.md)) | 2026-12-24 |
| 14 | Mobile | Installable web app (PWA). No native app for now | 2026-12-23 |
| 15 | Business structure | Register an NZ limited company before earning any revenue | 2026-12-23 |

## Direction set by the owner

These came from the owner directly rather than from the decisions table, and shape the open decisions below.

**Search-first home page (2026-12-23).** The home page is a search box first, with widgets underneath:
top places, best of a dish, near you, new openings, editorial lists, recently reviewed, category rankings,
trending, and recommendations. Each widget arrives in its milestone and links to a full, indexable page.
Which widgets show, and in what order, is configuration per city. See [PLAN.md](PLAN.md) and
[ARCHITECTURE.md](ARCHITECTURE.md).

**Free first, pay later (2026-12-23).** Everything runs on free tiers at launch. Google's Places API is the
one part we accept may cost money, because it gives visitors an accurate rating for a place. Once traffic
and ad income arrive, swap parts for paid services one at a time to improve the experience, following the
upgrade rule in [MONETISATION.md](MONETISATION.md#cost-control-free-first-pay-later).

## Open

Each row shows the current recommendation; none of these is agreed yet.

| # | Decision | Current recommendation | Decide by |
|---|---|---|---|
| 1 | Brand name and domain | A distinctive name, with .co.nz and .com bought before launch ("Foodie" is too generic to trademark) | M2 |
| 3 | Launch city | Auckland, then Wellington and Christchurch | M1 |
| 4 | Place catalogue | OpenStreetMap, plus Foursquare open data to fill gaps | M1 |
| 5 | Google ratings on place pages | Live Google rating, loaded on tap and capped at Google's free monthly lookups; a Google Maps link once the cap is reached | M2 |
| 6 | Hosting | Netlify Free from the start (allows ads); Vercel Pro once ad income covers it | M2 |
| 7 | Database | Neon (hosted Postgres + PostGIS), free plan first | M2 |
| 9 | Accounts and sign-in | Better Auth, running inside the app | M3 |
| 10 | Search | Postgres full-text and fuzzy search behind one search module; move to Typesense if suggestions get slow or miss | M1 |
| 11 | Analytics | Cloudflare Web Analytics or Umami Cloud free tier (no cookies) | M2 |
| 12 | Ad network | Google AdSense at launch | M2 |
| 13 | Review moderation | Publish, then screen automatically and via reports | M3 |

Milestones: M1 = browse-only MVP, M2 = public launch, M3 = community (accounts and reviews),
M4 = discovery (trending, recommendations, owner tools).
