"use client";

/**
 * "Near you" (M1-13): well-ranked open places near the visitor, as a home page widget or the full
 * /near page. The browser is asked for the position only when the visitor presses the button, or
 * straight away if they have already allowed this site. The position goes to POST /api/nearby,
 * rounded there, and is never stored or put in a URL.
 */
import { useCallback, useEffect, useState } from "react";
import { NEAR_HREF } from "@/lib/links";
import { formatDistance, NEAR_RADIUS_M } from "@/lib/nearby";
import type { NearPlace } from "@/lib/queries/nearby";
import { PlaceList, ScoreBadge, Widget } from "./home/WidgetFrame";

type State =
  | { kind: "idle" }
  | { kind: "busy"; message: string }
  | { kind: "done"; places: NearPlace[] }
  | { kind: "error"; message: string };

export function NearYou({ limit, variant }: { limit: number; variant: "widget" | "page" }) {
  const [state, setState] = useState<State>({ kind: "idle" });

  const locate = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setState({ kind: "error", message: "Your browser can't share your location." });
      return;
    }
    setState({ kind: "busy", message: "Finding you…" });
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setState({ kind: "busy", message: "Finding places near you…" });
        try {
          const res = await fetch("/api/nearby", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ lat: pos.coords.latitude, lon: pos.coords.longitude, limit }),
          });
          if (!res.ok) throw new Error(String(res.status));
          const { places } = (await res.json()) as { places: NearPlace[] };
          setState({ kind: "done", places });
        } catch {
          setState({ kind: "error", message: "Couldn't load places near you. Try again later." });
        }
      },
      () => setState({ kind: "error", message: "Couldn't get your location." }),
      { maximumAge: 10 * 60_000, timeout: 10_000 },
    );
  }, [limit]);

  // Already allowed: no need to make the visitor press the button again.
  useEffect(() => {
    let cancelled = false;
    navigator.permissions
      ?.query({ name: "geolocation" })
      .then((p) => {
        if (!cancelled && p.state === "granted") locate();
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [locate]);

  const body = (
    <div aria-live="polite">
      {state.kind === "idle" || state.kind === "error" ? (
        <div className="mt-3">
          {state.kind === "error" && <p className="mb-2 text-sm text-muted">{state.message}</p>}
          <p className="text-sm text-body">
            See well-ranked places within {NEAR_RADIUS_M / 1000} km of you. Your browser will ask first; your
            location isn&apos;t stored.
          </p>
          <button
            type="button"
            onClick={locate}
            className="mt-3 rounded-full border border-line px-4 py-1.5 text-sm font-medium text-stone-700 hover:border-orange-400"
          >
            Show places near me
          </button>
        </div>
      ) : state.kind === "busy" ? (
        <p className="mt-3 text-sm text-muted">{state.message}</p>
      ) : state.places.length === 0 ? (
        <p className="mt-3 text-sm text-muted">Nothing on Foodie near you yet.</p>
      ) : (
        <PlaceList
          rows={state.places}
          aside={(p) => (
            <span className="shrink-0 text-right text-sm">
              <ScoreBadge score={p.score} /> <span className="text-muted">{formatDistance(p.distance)}</span>
            </span>
          )}
        />
      )}
    </div>
  );

  if (variant === "page") return body;
  return (
    <Widget title="Near you" more={{ href: NEAR_HREF, label: "See all" }}>
      {body}
    </Widget>
  );
}
