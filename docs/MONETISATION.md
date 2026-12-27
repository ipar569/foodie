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

## Cost control: free first, pay later

Everything launches on free tiers, so until there is traffic the only cost is the domain. Google's Places API
is the one part allowed to cost money, because it gives visitors an accurate rating for a place. When traffic
and ad income arrive, parts are swapped for paid services one at a time to improve the experience.

**Upgrade rule.** Upgrade a part when (a) it has used more than 80% of its free limit two months running, or
it visibly hurts visitors (slow pages, downtime, failed sign-ins), and (b) the last three months of ad income
cover the new monthly cost with room to spare. One part at a time, the most-used first.

| Part | Free start | Upgrade when | Paid upgrade |
|---|---|---|---|
| App hosting | Cloudflare Workers Free via OpenNext (100,000 requests a day, 10 ms CPU per request) | Pages go over the CPU limit, or traffic nears 100,000 requests a day | Workers Paid (US$5/month, 10M requests included) |
| Database | Neon Free | Storage near the free limit, or compute runs out | Neon paid plan (usage-based) |
| Google ratings | Free monthly allowance (~1,000 lookups); tap to load; hard daily quota | Ad income per 1,000 page views clearly beats the lookup cost | Raise the quota, keep tap-to-load (~US$20 per 1,000 past the free allowance) |
| Maps | OpenFreeMap | Outages, or a custom style is needed | MapTiler paid plan or self-hosted tiles |
| Search | Postgres full-text + trigram | Suggestions slower than 150 ms, or many no-result searches | Typesense |
| Email | Resend Free | Over 100 sign-in emails a day | Resend Pro |
| Photos | Cloudflare R2 free 10 GB | Over 10 GB | R2 pay-as-you-go |
| Analytics | Cloudflare Web Analytics or Umami free | Need funnels or more events | Plausible or Umami paid |
| Errors | Sentry free | Error quota runs out | Sentry Team |
| Moderation | Keyword rules + report button | Reviews outgrow what we can read | Claude Haiku pre-screen, pay per use |

**Why Google ratings stay capped after launch.** Every place-page view that shows a Google rating is a paid
lookup once the free allowance is used. A new site usually earns well under that from ads per 1,000 page views,
so the rating loads only when a visitor taps for it, and a daily quota stops it at the free allowance.

Other rules: budget alerts on every account with a card on file, from day one; a daily quota on every Google
API; cache aggressively wherever terms allow. Prices are approximate and change; check before signing up.

## Integrity rule

**Money never touches the Foodie Score.** Paying businesses get visibility in clearly labelled slots and better tools,
never a better ranking. This is what makes the rankings worth visiting, and protects us under the Fair Trading Act.
