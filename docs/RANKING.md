# Ranking: the Foodie Score

Tabelog's insight is that **a raw average is a bad ranking**. A place with one 5★ review shouldn't beat a place
with 400 reviews averaging 4.6, and a reviewer who has thoughtfully rated 300 places should count for more than an
account created yesterday. Tabelog scores also sit in a compressed range: 3.5+ is very good and 4.0+ is exceptional,
which makes small differences meaningful.

## Rating scale (user-facing)

| ★ | Label |
|---|---|
| 1 | Worst place ever |
| 2 | Don't go there |
| 3 | It's okay |
| 4 | Pretty good |
| 5 | Best place on earth |

## Score formula (v1)

Implemented in [`src/lib/ranking/score.ts`](../src/lib/ranking/score.ts), with tests alongside.

1. **Reviewer weight** `w ∈ [0.2, 2.0]` for each review:
   - grows with the reviewer's number of reviews (log-scaled) and account age
   - reduced for reviewers whose ratings have very low variance (always 5★ or always 1★)
   - reduced for reviews flagged by moderation or written very soon after account creation
2. **Recency decay**: review weight × `0.5 ^ (age_days / half_life)` (half-life ≈ 2 years), so places that
   change hands or decline are reflected.
3. **Bayesian shrinkage** toward a prior mean `m` (the area/cuisine average, default 3.0) with prior strength `C`:

   ```
   score = (C·m + Σ wᵢ·rᵢ) / (C + Σ wᵢ)
   ```

   Few reviews → the score stays near 3.0. Many credible reviews → the score converges to their weighted mean.
4. **Display**: two decimals (e.g. **3.62**), with a confidence indicator based on `Σ w`.
   Places with total weight below a threshold show "Not enough reviews yet" instead of a score.

## Score job

`npm run scores:compute` ([`src/lib/ranking/job.ts`](../src/lib/ranking/job.ts)) rewrites `place_score` and
`dish_score` in one transaction, so it is safe to re-run and readers never see a half-written table.

- **Reviews**: `visible` reviews count; `flagged` ones are kept with weight 0; anything else (removed, pending) is
  left out. A reviewer's stats (review count, rating spread) come from the same counted reviews, and their account
  age from `app_user.created_at`. Until M3 there are no reviews, so every score is empty.
- **Editorial picks**: a place's `editorial_rank` is its best (1-based) position in any list in `content/lists/`.
  Picks that are missing, closed or in another city are reported and skipped (`npm run lists:check` fails on them).
- **Rows**: one `place_score` row per place with reviews or a pick, one `dish_score` row per dish rated at a place.
- **Priors**: the default prior (3.0) for now; city/cuisine and dish-in-city priors come with the live score (M3-06).

City lists sort by **Foodie Score, then editorial rank, then data completeness** (website, hours, address, cuisine),
then name. Filtered by a dish, the dish's own score comes first.

## Dish scores

The same formula applied to dish-level ratings, with the prior `m` = the average for that **dish type in that city**
(so "best laksa in Wellington" compares laksa with laksa).

## Trending

```
trend = (engagement_last_7d + 1) / (engagement_prev_28d / 4 + k)
```

Engagement = weighted sum of views, saves, list adds, reviews and shares. The smoothing constant `k` stops tiny
numbers from looking huge. Only places or dishes above a minimum volume qualify.

Views and shares are recorded from M2-09 (`engagement_event`, see [ARCHITECTURE.md](ARCHITECTURE.md)). They come from
browsers without a login, so weigh them low and cap how much one hour can add.

## Anti-gaming

- Rate limits per account/IP/device; one review per place per user (editable)
- Detect review bursts for a place, and clusters of new accounts rating the same place
- Owners and staff can't review their own (claimed) place
- Incentivised reviews must be disclosed (Fair Trading Act), and they are weighted at 0

## What is *not* in the score

Google, TripAdvisor or any other third-party ratings: we're not allowed to build derivative rankings from them
(see [DATA_SOURCES.md](DATA_SOURCES.md)). They're shown next to the score, with attribution, for context.
