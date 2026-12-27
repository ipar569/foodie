/**
 * Places near the visitor (M1-13): the full page behind the home page's "Near you" widget. The
 * browser is asked for the position on the page itself (src/components/NearYou.tsx), so nothing
 * about it is in the URL. Kept out of search engines: it has no content of its own.
 */
import type { Metadata } from "next";
import { NearYou } from "@/components/NearYou";
import { NEAR_MAX, NEAR_RADIUS_M } from "@/lib/nearby";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Places near you | Foodie",
  description: `Well-ranked places to eat within ${NEAR_RADIUS_M / 1000} km of you.`,
  path: "/near",
  noindex: true,
});

export default function NearPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <h1 className="text-3xl font-bold text-ink">Places near you</h1>
      <NearYou limit={NEAR_MAX} variant="page" />
    </div>
  );
}
