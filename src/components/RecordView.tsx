"use client";

/** Counts a view of the page it is on (M2-09). Renders nothing. */
import { useEffect } from "react";
import type { EngagementEvent } from "@/lib/engagement/events";
import { recordEvent } from "@/lib/engagement/queue";

export function RecordView({ event }: { event: EngagementEvent }) {
  // Re-running with an equal event is harmless: the queue counts each one once.
  useEffect(() => recordEvent(event), [event]);
  return null;
}
