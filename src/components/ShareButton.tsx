"use client";

/** Shares a page through the device's share sheet, or copies its link where there isn't one. */
import { useState } from "react";
import type { EngagementEvent } from "@/lib/engagement/events";
import { recordEvent } from "@/lib/engagement/queue";

export function ShareButton({ title, url, event }: { title: string; url: string; event: EngagementEvent }) {
  const [message, setMessage] = useState("");

  async function share() {
    setMessage("");
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
      } else {
        await navigator.clipboard.writeText(url);
        setMessage("Link copied");
      }
      recordEvent(event);
    } catch (e) {
      // Closing the share sheet isn't an error, and isn't a share.
      if (e instanceof DOMException && e.name === "AbortError") return;
      setMessage("Couldn't share this page. Copy its address instead.");
    }
  }

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={share}
        className="rounded-full border border-line px-4 py-2 text-sm text-ink hover:border-orange-400"
      >
        Share
      </button>
      <span role="status" className="text-sm text-muted">
        {message}
      </span>
    </div>
  );
}
