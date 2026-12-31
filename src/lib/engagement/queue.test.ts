import { describe, expect, it, vi } from "vitest";
import { MAX_BATCH } from "./events";
import { createEventQueue } from "./queue";

const view = (place: string) => ({ type: "view" as const, place });

describe("createEventQueue", () => {
  it("holds events and sends them together", () => {
    const send = vi.fn();
    const q = createEventQueue(send);
    q.add(view("a"));
    q.add(view("b"));
    expect(send).not.toHaveBeenCalled();
    q.flush();
    expect(send.mock.calls).toEqual([[[view("a"), view("b")]]]);
  });

  it("sends nothing when there is nothing new", () => {
    const send = vi.fn();
    const q = createEventQueue(send);
    q.flush();
    q.add(view("a"));
    q.flush();
    q.flush();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("counts the same event once, even after it was sent, but a share apart from a view", () => {
    const send = vi.fn();
    const q = createEventQueue(send);
    q.add(view("a"));
    q.flush();
    q.add(view("a"));
    q.add({ type: "share", place: "a" });
    q.flush();
    expect(send.mock.calls).toEqual([[[view("a")]], [[{ type: "share", place: "a" }]]]);
  });

  it("sends a full batch straight away", () => {
    const send = vi.fn();
    const q = createEventQueue(send);
    for (let i = 0; i <= MAX_BATCH; i++) q.add(view(`p${i}`));
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toHaveLength(MAX_BATCH);
  });
});
