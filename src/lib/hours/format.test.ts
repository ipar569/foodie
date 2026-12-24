import { describe, expect, it } from "vitest";
import { formatDay, formatTime, statusText, weekLines } from "./format";
import { parseOpeningHours } from "./parse";

// ICU may use narrow no-break spaces; compare with plain ones.
const plain = (s: string) => s.replace(/\s/gu, " ");
const L = "en-NZ";

describe("formatTime and formatDay", () => {
  it("uses the locale's clock and weekday names", () => {
    expect(plain(formatTime(17 * 60 + 30, L))).toBe("5:30 pm");
    expect(plain(formatTime(1440, L))).toBe("12:00 am");
    expect(formatDay(0, L)).toBe("Mon");
    expect(formatDay(6, L)).toBe("Sun");
  });
});

describe("weekLines", () => {
  it("groups consecutive days with the same hours", () => {
    const week = parseOpeningHours("Mo off; Tu-Fr 12:00-14:30,17:00-22:00; Sa,Su 17:00-22:00+")!.week;
    expect(weekLines(week, L).map((l) => ({ days: l.days, times: plain(l.times) }))).toEqual([
      { days: "Mon", times: "Closed" },
      { days: "Tue–Fri", times: "12:00 pm–2:30 pm, 5:00 pm–10:00 pm" },
      { days: "Sat–Sun", times: "5:00 pm–10:00 pm or later" },
    ]);
  });

  it("describes 24 hours and open ends", () => {
    expect(weekLines(parseOpeningHours("24/7")!.week, L)).toEqual([
      { days: "Mon–Sun", times: "Open 24 hours" },
    ]);
    expect(plain(weekLines(parseOpeningHours("Mo-Su 17:00+")!.week, L)[0].times)).toBe("from 5:00 pm");
  });
});

describe("statusText", () => {
  it("describes each state", () => {
    expect(plain(statusText({ state: "open", closesAt: 22 * 60 }, L))).toBe("Open now · closes 10:00 pm");
    expect(statusText({ state: "open", closesAt: null }, L)).toBe("Open now");
    expect(plain(statusText({ state: "closed", opensAt: { inDays: 0, day: 2, minute: 17 * 60 } }, L))).toBe(
      "Closed · opens 5:00 pm",
    );
    expect(plain(statusText({ state: "closed", opensAt: { inDays: 1, day: 3, minute: 7 * 60 } }, L))).toBe(
      "Closed · opens tomorrow 7:00 am",
    );
    expect(plain(statusText({ state: "closed", opensAt: { inDays: 3, day: 1, minute: 7 * 60 } }, L))).toBe(
      "Closed · opens Tue 7:00 am",
    );
    expect(statusText({ state: "closed", opensAt: null }, L)).toBe("Closed");
    expect(statusText({ state: "unknown", reason: "public-holiday" }, L)).toBe(
      "Public holiday: check with the venue",
    );
    expect(statusText({ state: "unknown", reason: "late" }, L)).toBe(
      "May be open late: check with the venue",
    );
  });
});
