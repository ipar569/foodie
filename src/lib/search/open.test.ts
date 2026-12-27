import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { isOpenAt, openNowSql } from "./open";

describe("isOpenAt", () => {
  it("accepts a weekday and a minute of the day", () => {
    expect(isOpenAt({ day: 0, minute: 0 })).toBe(true);
    expect(isOpenAt({ day: 6, minute: 1439 })).toBe(true);
  });

  it("refuses anything else", () => {
    for (const at of [
      null,
      {},
      { day: 7, minute: 0 },
      { day: -1, minute: 0 },
      { day: 1, minute: 1440 },
      { day: 1.5, minute: 0 },
    ])
      expect(isOpenAt(at)).toBe(false);
  });

  it("is checked before building SQL", () => {
    expect(() => openNowSql(sql`p.hours`, { day: 9, minute: 0 })).toThrow();
  });
});
