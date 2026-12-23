/**
 * The ONLY way to place an ad on the site. See docs/MONETISATION.md.
 *
 * Rules enforced here:
 *  - always labelled "Ad"
 *  - fixed reserved height so it never causes layout shift
 *  - styled like a content card (native/in-feed), never an overlay or pop-up
 *
 * Per-page budgets (max ads per page / per N list items) are enforced by
 * `shouldShowAdAt()` for lists.
 */

export type AdVariant = "in-feed" | "sidebar";

const HEIGHTS: Record<AdVariant, string> = {
  "in-feed": "min-h-[120px]",
  sidebar: "min-h-[250px]",
};

/** Show an in-feed ad after every `every` items, up to `max` ads per list. */
export function shouldShowAdAt(index: number, every = 8, max = 2): boolean {
  const position = index + 1;
  return position % every === 0 && position / every <= max;
}

export function AdSlot({ variant = "in-feed", slotId }: { variant?: AdVariant; slotId?: string }) {
  const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;

  return (
    <aside
      aria-label="Advertisement"
      className={`relative rounded-xl border border-dashed border-stone-300 bg-stone-50 ${HEIGHTS[variant]} flex items-center justify-center`}
    >
      <span className="absolute left-3 top-2 text-[11px] font-medium uppercase tracking-wide text-stone-400">
        Ad
      </span>
      {client && slotId ? (
        <ins
          className="adsbygoogle block w-full"
          data-ad-client={client}
          data-ad-slot={slotId}
          data-ad-format="fluid"
          data-full-width-responsive="true"
        />
      ) : (
        <span className="text-sm text-stone-400">Ad placeholder</span>
      )}
    </aside>
  );
}
