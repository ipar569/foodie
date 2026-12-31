/**
 * POST /api/events {events: [...]} → 204. What a visitor viewed or shared, for trending (M4-01),
 * sent in batches by src/lib/engagement/queue.ts. Nothing about the visitor is read or stored.
 */
import { parseEventsRequest } from "@/lib/engagement/events";
import { recordEvents } from "@/lib/engagement/record";
import { hasDatabase } from "@/lib/queries/city";

export async function POST(request: Request) {
  // Browsers say where a request comes from; other sites' pages have no business reporting views.
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return Response.json({ error: "not allowed" }, { status: 403 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "send JSON" }, { status: 400 });
  }
  const r = parseEventsRequest(body);
  if (!r.ok) return Response.json({ error: r.error }, { status: 400 });
  if (!hasDatabase()) return Response.json({ error: "not available" }, { status: 503 });

  await recordEvents(r.events);
  return new Response(null, { status: 204 });
}
