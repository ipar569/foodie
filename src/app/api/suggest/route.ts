/**
 * GET /api/suggest?country=nz&city=auckland&q=ram → grouped suggestions for the search box
 * (dishes, cuisines, suburbs, places), from src/lib/search. Target: p95 under 150 ms
 * (see src/lib/search/suggest.perf.int.test.ts).
 */
import type { NextRequest } from "next/server";
import { hasDatabase } from "@/lib/queries/city";
import { suggest } from "@/lib/search";
import { parseSuggestParams } from "@/lib/search/params";

/** Catalogue data changes at most nightly, so browsers and a CDN may reuse answers for a while. */
const CACHE_CONTROL = "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400";

export async function GET(request: NextRequest) {
  const params = parseSuggestParams(request.nextUrl.searchParams);
  if (!params.ok) return Response.json({ error: params.error }, { status: params.status });
  if (!hasDatabase()) return Response.json({ error: "search is not available" }, { status: 503 });

  const suggestions = await suggest(params.q, params.city);
  return Response.json(suggestions, { headers: { "Cache-Control": CACHE_CONTROL } });
}
