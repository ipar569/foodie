# Foodie: Product Plan

> Working name: **Foodie** (launching as **Foodie NZ**). It's a "Tabelog for everywhere": a place to find
> the best food by **dish**, **category** and **area**, with rankings people can trust.
> New Zealand is the first region. Everything is designed so more countries can be added later.

---

## 1. Vision

Google Maps is good at telling you *where* a restaurant is. It is bad at telling you *what is worth
eating* and *what is genuinely the best in your area*. Star ratings bunch up at 4.3 to 4.7, they're easy
to game, and you can't ask "best laksa in Wellington" or "trending dumplings on the North Shore".

Foodie aims to be the central, food-first place to:

- **Browse** places by area (country → region → city → suburb), cuisine and category.
- **Rank** places and **dishes** with a credibility-weighted score (Tabelog-style), not a raw average.
- **Discover** new openings, trending places, and trending dishes.
- Later on, **review, save, share and get personal recommendations**.

## 2. Target users

| Persona | Need |
|---|---|
| Local foodie | "What's the best ramen in Auckland, *really*?" Rankings they trust, new openings. |
| Casual diner / visitor | "Good food near me tonight", quick and with no ad clutter. |
| Restaurant owner | Visibility, an accurate listing, insight into what diners say. (This user also brings in revenue, see [MONETISATION.md](MONETISATION.md).) |

## 3. Guiding principles

1. **Food first.** Dishes are first-class objects, not just tags on a restaurant.
2. **Trustworthy rankings.** Scores are weighted, explainable, and resistant to gaming. See [RANKING.md](RANKING.md).
3. **Respect the user.** No pop-ups, no interstitials, no "click X to continue". Ads are clearly labelled and blend into the layout.
4. **Legally clean data.** Every external source is used within its licence terms. See [DATA_SOURCES.md](DATA_SOURCES.md). This is the biggest risk in the whole project.
5. **Global-ready from day one.** Region-first URLs and data model (`/nz/auckland/ponsonby`), plus currency, locale and timezone per region.
6. **SEO is the growth engine.** Server-rendered, fast pages like "Best pho in Christchurch" are how people will find the site.

## 4. Phased roadmap

### Phase 0: Foundations (weeks 0–2)
- [x] Repo, Next.js app, CI
- [x] Postgres + PostGIS (local via Docker), Drizzle schema, migrations
- [ ] Hosted Postgres (Supabase or Neon)
- [x] Auckland seeded from OpenStreetMap (~5,700 places, 360 suburbs)
- [ ] Seed Wellington and Christchurch
- [ ] Decide on data sources and sign up for API keys (see DATA_SOURCES.md)
- [ ] Domain name and branding check (trademark search for the final name)

### Phase 1: Read-only MVP "Foodie NZ" (weeks 2–8)
Goal: a fast, good-looking, SEO-indexable directory for **Auckland first**, then Wellington and Christchurch.
- Place pages: name, address, hours, price level, cuisine, photos (licensed), map, external rating summary with attribution
- Browse: by city → suburb → cuisine/category; "near me"
- Search: places, cuisines, dishes (Postgres full-text first, Typesense/Meilisearch later)
- Rankings v0: the "Foodie Score" built from licensed signals (see RANKING.md)
- Curated lists: "New this month", "Best brunch in Ponsonby" (editorial and data-driven)
- Ads v0: one in-feed native ad slot per list page plus a sidebar slot on desktop (AdSense)
- Analytics (privacy-friendly: Plausible/Umami) and Search Console

### Phase 2: Community (months 2–4)
- Accounts (email magic link plus Google/Apple sign-in)
- **User reviews** on a 5-point scale:
  1 *Worst place ever* · 2 *Don't go there* · 3 *It's okay* · 4 *Pretty good* · 5 *Best place on earth*
- Dish-level reviews ("rate the dishes you had"), with photos
- **Saved lists** (private / unlisted / public) and **shareable list links** with nice OG preview images
- Moderation: report button, profanity/abuse filters, an LLM-assisted triage queue, and rate limits
- Reviewer credibility (feeds into the Foodie Score)

### Phase 3: Discovery and personalisation (months 4–8)
- **Trending places / trending dishes** (velocity of saves, views and reviews over a rolling window)
- **Personal recommendations** ("because you loved X"), starting with simple collaborative filtering plus embeddings
- Follow reviewers, follow lists
- Restaurant owner "claim your listing" (verified badge, menu upload, reply to reviews)

### Phase 4: Scale and expand (month 8+)
- Native app (Expo/React Native) or PWA
- Second country (Australia is the natural next step; the region model already supports it)
- Business tools: insights dashboard, promoted listings, booking integrations

## 5. Success metrics

| Phase | Metric |
|---|---|
| 1 | Indexed pages, organic search sessions, time on page, return visitors |
| 2 | Registered users, reviews per week, % of places with ≥ 3 Foodie reviews |
| 3 | Saves/shares per user, recommendation click-through, 30-day retention |
| Revenue | RPM (revenue per 1,000 page views), business sign-ups, infra cost / revenue < 1 |

## 6. Top risks

| Risk | Mitigation |
|---|---|
| **Data licensing**: Google and other review sites restrict storing, ranking and redisplaying their content | Use Google only within its terms (live display plus attribution, cache only place IDs). Build our own score from permitted signals and, above all, **our own users' reviews**. Details in DATA_SOURCES.md. |
| API costs grow with traffic | Fetch on demand with caching where allowed, prefer cheaper SKUs and open data, and set budget alerts |
| Cold start (no reviews yet) | Seed with editorial lists, owner-claimed menus, and launch campaigns in one city |
| Fake or abusive reviews | Credibility weighting, rate limits, moderation, and the NZ Fair Trading Act policy on incentivised reviews |
| Defamation and harmful content | Clear content policy, notice-and-takedown process, Harmful Digital Communications Act safe-harbour process |
| Privacy | NZ Privacy Act 2020 compliant privacy policy, minimal personal data, data export and deletion |

See also: [ARCHITECTURE.md](ARCHITECTURE.md) · [DATA_SOURCES.md](DATA_SOURCES.md) · [RANKING.md](RANKING.md) · [MONETISATION.md](MONETISATION.md)
