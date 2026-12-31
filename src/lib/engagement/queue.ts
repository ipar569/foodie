/**
 * The browser's side of engagement events: hold them and send them in batches, so reading five
 * pages costs one request and one database write instead of five.
 */
import { MAX_BATCH, type EngagementEvent } from "./events";

/**
 * Holds events until `flush`, or until there are MAX_BATCH. The same event counts once per queue,
 * so going back and forth between two pages isn't popularity.
 */
export function createEventQueue(send: (events: EngagementEvent[]) => void) {
  const seen = new Set<string>();
  let pending: EngagementEvent[] = [];

  function flush() {
    if (pending.length === 0) return;
    const batch = pending;
    pending = [];
    send(batch);
  }

  function add(event: EngagementEvent) {
    const key = JSON.stringify(event);
    if (seen.has(key)) return;
    seen.add(key);
    pending.push(event);
    if (pending.length >= MAX_BATCH) flush();
  }

  return { add, flush };
}

/** A beacon outlives the page it was sent from. If the browser won't take it, the event is lost: fine. */
function sendToServer(events: EngagementEvent[]) {
  navigator.sendBeacon?.("/api/events", JSON.stringify({ events }));
}

let queue: ReturnType<typeof createEventQueue> | undefined;

/**
 * Report an event, from the browser only. Kept in memory (nothing is stored on the device) and
 * sent when the visitor leaves the page or switches away from it.
 */
export function recordEvent(event: EngagementEvent) {
  if (!queue) {
    const q = createEventQueue(sendToServer);
    queue = q;
    // Phones often never fire pagehide; some browsers skip visibilitychange on navigation.
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") q.flush();
    });
    window.addEventListener("pagehide", q.flush);
  }
  queue.add(event);
}
