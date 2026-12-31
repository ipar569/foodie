/**
 * Engagement events (M2-09): what a browser may report to POST /api/events, and the checks on it.
 * An event says what was viewed or shared, never who did it. No database access here, so the
 * browser and the route handler share it.
 */
import { cleanSlug } from "@/lib/slug";

/** Saves and list adds arrive with saved lists (M3-07), and reviews with M3-03, from the server. */
const REPORTED_TYPES = ["view", "share"] as const;
export type ReportedType = (typeof REPORTED_TYPES)[number];

/** A place by its short id, or a dish by its slug on a city's dish page. */
export type EngagementEvent =
  { type: ReportedType; place: string } | { type: ReportedType; dish: string; country: string; city: string };

/** The most events in one request; the browser sends a full batch as soon as it has this many. */
export const MAX_BATCH = 20;

export type EventsRequest = { ok: true; events: EngagementEvent[] } | { ok: false; error: string };

function parseEvent(v: unknown): EngagementEvent | null {
  if (typeof v !== "object" || v === null) return null;
  const e = v as Record<string, unknown>;
  const type = REPORTED_TYPES.find((t) => t === e.type);
  if (!type) return null;
  if (typeof e.place === "string") return /^[0-9a-z]{1,16}$/.test(e.place) ? { type, place: e.place } : null;
  const slug = (x: unknown) => (typeof x === "string" ? cleanSlug(x) : undefined);
  const [dish, country, city] = [slug(e.dish), slug(e.country), slug(e.city)];
  return dish && country && city ? { type, dish, country, city } : null;
}

/** `{events: [...]}` with 1 to MAX_BATCH events. One bad event refuses the lot: only our pages send these. */
export function parseEventsRequest(body: unknown): EventsRequest {
  const list = typeof body === "object" && body !== null ? (body as { events?: unknown }).events : undefined;
  if (!Array.isArray(list) || list.length === 0 || list.length > MAX_BATCH)
    return { ok: false, error: `events must be a list of 1 to ${MAX_BATCH}` };
  const events = list.map(parseEvent);
  if (!events.every((e) => e !== null)) return { ok: false, error: "unknown or malformed event" };
  return { ok: true, events };
}
