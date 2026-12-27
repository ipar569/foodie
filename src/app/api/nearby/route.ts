/**
 * POST /api/nearby {lat, lon, limit?} → well-ranked open places near the visitor, for "Near you"
 * (src/lib/nearby.ts). POST so the position never sits in a URL; the answer is not stored by
 * browsers or caches, since it says where the visitor is.
 */
import { listPlacesNear } from "@/lib/queries/nearby";
import { hasDatabase } from "@/lib/queries/city";
import { parseNearbyRequest } from "@/lib/nearby";

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "send JSON" }, { status: 400, headers: NO_STORE });
  }
  const r = parseNearbyRequest(body);
  if (!r.ok) return Response.json({ error: r.error }, { status: 400, headers: NO_STORE });
  if (!hasDatabase()) return Response.json({ error: "not available" }, { status: 503, headers: NO_STORE });

  const places = await listPlacesNear(r.lat, r.lon, r.limit);
  return Response.json({ places }, { headers: NO_STORE });
}
