# Monetisation

**Goal:** cover infrastructure and API costs early, then grow into a sustainable business, **without hurting the
browsing experience**.

## Ad experience rules (non-negotiable)

- ❌ No pop-ups, interstitials, "click X to continue", auto-playing video or audio, or sticky ads that cover content
- ❌ No ads inside a review's text or between a place's name and its score
- ✅ Ads are **clearly labelled** ("Ad" / "Sponsored") and styled like the surrounding cards (native/in-feed)
- ✅ At most **1 ad per ~8 list items**, and at most **2 ad units per page** above the fold on desktop, 1 on mobile
- ✅ Fixed-size ad slots so ads never cause layout shift (good for users *and* SEO Core Web Vitals)
- ✅ Logged-in "supporters" (see below) see no ads

These rules are enforced in code by a single `<AdSlot>` component with a page-level budget, so nobody can
accidentally add ad spam later.

## Revenue streams, by phase

| Phase | Stream | Notes |
|---|---|---|
| 1 | **Google AdSense (in-feed / in-article native)** | Easiest start. Expect low RPM (roughly NZ$1–5 per 1k page views) until traffic grows. Requires a privacy policy and consent handling. |
| 1 | **Affiliate links** | Restaurant booking platforms (e.g. First Table, OpenTable/ResDiary partners), food tours, cooking classes. Labelled "Book" buttons. |
| 2 | **Sponsored placements** | "Sponsored" card at the top of relevant category pages, clearly labelled and **never** inserted into the ranked list itself. Rankings must stay incorruptible. |
| 2 | **Claim your listing: Free / Pro** | Free: verify, edit hours/menu, reply to reviews. Pro (e.g. NZ$29–79/month): photo gallery, menu highlights, analytics (views, saves, search terms), promotion credits. |
| 3 | **Supporter membership** | NZ$3–5/month: ad-free, advanced filters, unlimited lists, early access to "New openings". |
| 3+ | **Direct ad sales** | Food and drink brands, food festivals, delivery apps, with higher RPM than AdSense once traffic is meaningful. |
| 3+ | **Data insights (aggregated, anonymised)** | Trend reports for hospitality businesses, built only from first-party data. |

## Cost control (so revenue doesn't need to be large early)

- Use open data (OSM/LINZ) for the place catalogue; call Google Places only for live details on page views
- Cache aggressively wherever terms allow; statically render list pages with ISR
- Free/cheap tiers: Vercel Hobby→Pro, Supabase/Neon free→Pro, Cloudflare in front
- Budget alerts on Google Cloud **from day one** (hard quota caps per API)

Rough early monthly cost (Phase 1, a few thousand visitors/day): ~NZ$0–150, mostly hosting and database.
Google Places costs depend heavily on the field masks used and on traffic. See [DATA_SOURCES.md](DATA_SOURCES.md).

## Integrity rule

**Money never touches the Foodie Score.** Paying businesses get visibility in clearly labelled slots and better tools,
never a better ranking. This is what makes the rankings worth visiting, and protects us under the Fair Trading Act.
