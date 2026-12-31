# Data Sources and Licensing

> ⚠️ **Read this before writing any ingestion code.** The original idea was to "use Google reviews and other existing
> reviews from multiple sources to build rankings", and that idea collides with most providers' terms of service.
> This doc sets out what we can and can't do, and a strategy that still gets us to a Tabelog-style site.
>
> *This is a planning summary, not legal advice. Re-check each provider's current terms before launch,
> because they change often.*

## 1. Google Maps Platform (Places API)

**Useful for:** discovering places, place IDs, address, hours, price level, photos, rating, review count, and up to 5 reviews.

**Key restrictions (Maps Platform Terms + Service Specific Terms):**
- **No caching** of Google Maps content, except:
  - `place_id` can be stored indefinitely (it's the join key).
  - lat/lng can be cached for at most 30 days.
- **No scraping** and no bulk export of content.
- **No creating content from Google Maps content.** Aggregating Google ratings or reviews into *our own* ranking
  or derivative dataset is the textbook example of what's not allowed.
- Places data shown on a map must be on a **Google map** (not Mapbox/MapLibre).
- **Attribution** ("Google" logo / review author attribution) must be shown wherever the content is displayed.

**Pricing (since March 2025, per SKU with a monthly free cap):** fields in the request's *field mask* decide the SKU.
Asking for `reviews`/`rating` puts the call in the *Enterprise (+ Atmosphere)* tier: about 1,000 free calls/month,
then roughly US$20–40 per 1,000. Basic fields (name, address, location) are much cheaper and come with a 10k free cap.

**At launch we don't call Google at all** (decision 5, 2027-01-01): place pages only link to Google Maps, because the
API needs a billing account. If a live rating is added later, these rules apply.

**How we would use it:**
- ✅ Store `google_place_id` against each place.
- ✅ On a place page, show Google's rating and review count **live, when the visitor taps "Show Google rating"**, in a
  clearly attributed "From Google" box. Never stored. Not shown in lists, widgets or on our own map.
- ✅ A daily quota on the Places API keeps lookups inside Google's free monthly allowance; past the cap the page
  shows a "View on Google Maps" link instead. Raise the quota only when ad income covers it
  (see [MONETISATION.md](MONETISATION.md#cost-control-free-first-pay-later)).
- ❌ Do **not** feed Google ratings or review text into the Foodie Score, sorting, trending calculations,
  dish extraction, or the search index.
- ⚠️ Google's policy pages are not fully consistent about showing Places data without a Google map. Confirm the
  current terms before a live rating ships (decision 5, see [DECISIONS.md](DECISIONS.md)).

## 2. Other review platforms

| Source | Status in NZ | Notes |
|---|---|---|
| **TripAdvisor Content API** | Good restaurant coverage | Free tier exists, with strict display and attribution rules. Same no-derivative-ranking constraints. Display only. |
| **Yelp Fusion** | Weak in NZ | Restrictive terms, not worth it. |
| **Zomato** | Left NZ | Not available. |
| **Foursquare Places API** | Decent POI coverage | Not needed: we use Foursquare's open data instead (OS Places, section 3). |
| **Scraping any review site** | ❌ | Breaches ToS, creates legal risk and gets you blocked. Don't. |

## 3. Open and public data (can store and derive from)

| Source | Use | Licence |
|---|---|---|
| **OpenStreetMap** (amenity=restaurant/cafe/fast_food…) | Base list of places, cuisine tags, coordinates | ODbL: attribution, and share-alike applies to derived *databases* |
| **Foursquare OS Places** | Fills gaps in the OSM place list; categories (decision 4, M1-15) | Apache 2.0: keep the licence and its notice. Needs a free Places Portal account and access token; served as an Iceberg catalog, read with DuckDB |
| **LINZ** (Land Information NZ) | Addresses, suburb boundaries | CC BY 4.0 |
| **Stats NZ** geographic boundaries | Region / territorial authority / SA2 areas | CC BY 4.0 |
| **Council food safety grades** (e.g. Auckland Council Food Grades, which some councils publish) | "Food safety grade A" badge, a trust signal | Check each council's terms |
| **NZBN / Companies Office** | Business verification for claim-your-listing | Public API |

## 4. First-party data (where the real value lives)

Tabelog's moat isn't data from anyone else: it's **its own users' reviews, weighted by reviewer credibility**.
Ours will be too:

- User reviews (1–5 with the Foodie labels), dish ratings, photos
- Saves, list additions, shares, page views (implicit signals for trending)
- Owner-supplied menus, photos, hours (claimed listings)
- Editorial lists written by us or by invited local food writers

## 5. Recommended strategy

1. **Place catalogue** = OSM + Foursquare (stored, ours to rank), joined to `google_place_id` for live display.
2. **Phase 1 Foodie Score** = signals we're allowed to compute on: editorial picks, owner data completeness,
   council food grade, engagement (views/saves), and (once available) Foodie user reviews.
   External ratings are **shown alongside** with attribution, not mixed in.
3. **Phase 2+** = Foodie Score driven mainly by first-party reviews (see RANKING.md).
4. **Dish data** = menus (owner-uploaded or from the restaurant's own site, with permission), plus dishes mentioned in
   *our own* users' reviews (LLM extraction is fine here because it's our content).
5. Keep a `source` and `licence` column on every ingested record so we can purge a source cleanly if terms change.

## 6. Current status

- ✅ **OpenStreetMap is the place catalogue for Auckland** (`npm run osm:fetch && npm run db:seed`):
  ~5,700 named restaurants, cafes, takeaways, bakeries, ice cream shops and food courts, plus 360 suburbs/towns.
  OSM `cuisine` tags are split into cuisines ("Japanese") and dishes ("Ramen", "Fish and chips").
  Every place keeps an `external_ref` (`source = osm`, `licence = ODbL-1.0`), and pages credit OSM.
  Opening hours from OSM are stored in `place.hours` with `source` and `licence` too, and owner-supplied
  hours replace them once a listing is claimed. On public holidays we show "check with the venue", never a guess.
- ✅ **Wellington and Christchurch** come from OSM the same way (`npm run osm:fetch -- wellington`, then
  `npm run db:seed -- wellington`). Wellington is the four city councils of the urban area (Wellington, Lower
  Hutt, Upper Hutt, Porirua); Christchurch is Christchurch City, Banks Peninsula included. Areas are chosen by the
  Wikidata id on their OSM boundary (`src/lib/osm/regions.ts`).
- **Foursquare OS Places gap-fill** (decision 4, `npm run fsq:import -- <city>`): sign in at the Places Portal,
  generate a token, run the portal's DuckDB snippet, then the query `--sql` prints, which writes
  `data/fsq/<city>.jsonl`. The import skips places Foursquare marks closed or flags (closed, doesn't exist,
  duplicate, private, inappropriate), places not refreshed in the last year (Foursquare's own guidance;
  `--max-age-days` changes it), drinks-only venues, and places more than 6 km from any of the city's suburbs.
  A place we have from OSM only gets a link (`external_ref`, `source = foursquare`, `licence = Apache-2.0`); OSM
  stays the source of its details. Anything else is added. Nothing is deleted: a place we added that OSM later
  lists too is reported as a possible duplicate to sort out by hand. The footer credits Foursquare. The category
  mapping in `src/lib/fsq/normalise.ts` was written without the full taxonomy to hand, so check the report's
  "kept as restaurants without a mapping" and "skipped as not food" lists on each city's first import.
- **New openings**: OSM rarely has an opening date (`start_date`, ~0.3% of Auckland places), so `place.opened_on`
  is set when it does and `place.first_seen_at` records when a later catalogue refresh first found a place. A
  city's first import leaves `first_seen_at` empty (those places were already there), so the "New openings"
  source is empty right after a fresh seed rather than listing the whole catalogue as new. A known opening date
  wins: an old place that has only just been mapped isn't new.
- Known gaps: only ~10% of places have `addr:suburb`; the rest are given the nearest suburb point within 6 km
  (good enough for browsing; replace with Stats NZ / LINZ suburb polygons later). OSM cuisine tagging is
  patchy, and closed places linger until someone edits OSM. Owner claims and user reports will fix this over time.
- The raw extract (`data/`) is git-ignored; re-fetch rather than committing third-party dumps.

## 7. Legal checklist before launch (NZ)

- [ ] Terms of use and content policy (user reviews: no defamation, no harassment, honest experience only)
- [ ] Privacy policy (Privacy Act 2020, IPPs; Google/AdSense cookies disclosure)
- [ ] Fair Trading Act 1986: no fake or incentivised reviews without disclosure; label sponsored placements clearly
- [ ] Harmful Digital Communications Act 2015: complaint/takedown process (online content host safe harbour)
- [ ] Defamation Act 1992: response process for business complaints
- [ ] Attribution and display compliance for every API in use
- [ ] Trademark check for the final brand name
