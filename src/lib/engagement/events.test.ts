import { describe, expect, it } from "vitest";
import { MAX_BATCH, parseEventsRequest } from "./events";

describe("parseEventsRequest", () => {
  it("keeps only what was viewed or shared", () => {
    expect(
      parseEventsRequest({
        events: [
          { type: "view", place: "ramenya", ip: "203.0.113.7", user: "someone" },
          { type: "share", dish: "ramen", country: "nz", city: "auckland", at: "2026-12-31T00:00:00Z" },
        ],
      }),
    ).toEqual({
      ok: true,
      events: [
        { type: "view", place: "ramenya" },
        { type: "share", dish: "ramen", country: "nz", city: "auckland" },
      ],
    });
  });

  it("refuses a list that is missing, empty or too long", () => {
    const view = { type: "view", place: "ramenya" };
    for (const body of [null, "x", {}, { events: view }, { events: [] }])
      expect(parseEventsRequest(body).ok).toBe(false);
    expect(parseEventsRequest({ events: Array(MAX_BATCH).fill(view) }).ok).toBe(true);
    expect(parseEventsRequest({ events: Array(MAX_BATCH + 1).fill(view) }).ok).toBe(false);
  });

  it("refuses the whole list when one event is malformed or not for browsers to report", () => {
    for (const bad of [
      null,
      {},
      { type: "view" },
      { type: "review", place: "ramenya" },
      { type: "save", place: "ramenya" },
      { type: "view", place: "Ramen Ya" },
      { type: "view", place: 7 },
      { type: "view", dish: "ramen" },
      { type: "view", dish: "ramen", country: "nz", city: "'; drop table place" },
    ])
      expect(parseEventsRequest({ events: [{ type: "view", place: "ramenya" }, bad] }).ok).toBe(false);
  });
});
