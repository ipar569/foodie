import { describe, expect, it } from "vitest";
import { parseOpeningHours, type Week } from "./parse";
import { hoursStatus, localTime, type LocalTime } from "./status";

const week = (raw: string): Week => parseOpeningHours(raw)!.week;
const at = (day: number, hh: number, mm = 0): LocalTime => ({
  date: "2026-03-04",
  day,
  minute: hh * 60 + mm,
});
const MO = 0,
  TU = 1,
  FR = 4,
  SA = 5,
  SU = 6;

describe("localTime", () => {
  it("converts to the city's wall clock, across daylight saving", () => {
    // 2026-03-04 00:30 UTC is 13:30 Wednesday in Auckland (NZDT, +13).
    expect(localTime(new Date("2026-03-04T00:30:00Z"), "Pacific/Auckland")).toEqual({
      date: "2026-03-04",
      day: 2,
      minute: 13 * 60 + 30,
    });
    // 2026-07-01 23:15 UTC is 11:15 Thursday 2 July (NZST, +12).
    expect(localTime(new Date("2026-07-01T23:15:00Z"), "Pacific/Auckland")).toEqual({
      date: "2026-07-02",
      day: 3,
      minute: 11 * 60 + 15,
    });
  });

  it("reports midnight as 0, not 24", () => {
    expect(localTime(new Date("2026-07-01T12:00:00Z"), "Pacific/Auckland").minute).toBe(0);
  });
});

describe("hoursStatus", () => {
  const cafe = week("Mo-Fr 07:00-15:00; Sa 08:00-14:00");

  it("is open inside a span, with its closing time", () => {
    expect(hoursStatus(cafe, at(MO, 7), false)).toEqual({
      state: "open",
      closesAt: 15 * 60,
    });
    expect(hoursStatus(cafe, at(MO, 14, 59), false)).toEqual({
      state: "open",
      closesAt: 15 * 60,
    });
  });

  it("is closed at closing time, and says when it opens next", () => {
    expect(hoursStatus(cafe, at(MO, 15), false)).toEqual({
      state: "closed",
      opensAt: { inDays: 1, day: TU, minute: 7 * 60 },
    });
    expect(hoursStatus(cafe, at(MO, 6), false)).toEqual({
      state: "closed",
      opensAt: { inDays: 0, day: MO, minute: 7 * 60 },
    });
    expect(hoursStatus(cafe, at(SA, 16), false)).toEqual({
      state: "closed",
      opensAt: { inDays: 2, day: MO, minute: 7 * 60 },
    });
  });

  it("finds the next span later the same day", () => {
    const split = week("Mo-Su 11:00-15:00, 17:00-22:00");
    expect(hoursStatus(split, at(FR, 16), false)).toEqual({
      state: "closed",
      opensAt: { inDays: 0, day: FR, minute: 17 * 60 },
    });
  });

  it("stays open after midnight on yesterday's late hours", () => {
    const bar = week("Su-Th 11:30-02:00; Fr,Sa 11:30-03:00");
    expect(hoursStatus(bar, at(SA, 2, 30), false)).toEqual({
      state: "open",
      closesAt: 3 * 60,
    });
    expect(hoursStatus(bar, at(SA, 23), false)).toEqual({
      state: "open",
      closesAt: 3 * 60,
    });
    expect(hoursStatus(bar, at(MO, 2, 30), false).state).toBe("closed"); // Sunday closed at 02:00
  });

  it("says closing at midnight as 0", () => {
    expect(hoursStatus(week("Mo-Su 11:00-24:00"), at(TU, 23), false)).toEqual({
      state: "open",
      closesAt: 0,
    });
  });

  it("is open with no closing time for an open end", () => {
    expect(hoursStatus(week("Mo-Su 17:00+"), at(TU, 23), false)).toEqual({
      state: "open",
      closesAt: null,
    });
  });

  it("asks to check with the venue past the listed time of 22:00+", () => {
    const w = week("Fr 11:00-22:00+");
    expect(hoursStatus(w, at(FR, 21), false)).toEqual({
      state: "open",
      closesAt: 22 * 60,
    });
    expect(hoursStatus(w, at(FR, 23), false)).toEqual({
      state: "unknown",
      reason: "late",
    });
  });

  it("keeps asking after midnight, until 06:00, for open-ended hours", () => {
    const evening = week("Fr 11:00-22:00+");
    expect(hoursStatus(evening, at(SA, 0, 30), false)).toEqual({ state: "unknown", reason: "late" });
    expect(hoursStatus(evening, at(SA, 6), false).state).toBe("closed");

    const night = week("Fr 20:00-02:00+");
    expect(hoursStatus(night, at(SA, 1), false)).toEqual({ state: "open", closesAt: 2 * 60 });
    expect(hoursStatus(night, at(SA, 2, 30), false)).toEqual({ state: "unknown", reason: "late" });
    expect(hoursStatus(night, at(SA, 7), false)).toEqual({
      state: "closed",
      opensAt: { inDays: 6, day: FR, minute: 20 * 60 },
    });
  });

  it("asks to check with the venue on a public holiday, even with a PH rule", () => {
    expect(hoursStatus(week("Mo-Su,PH 09:00-17:00"), at(MO, 12), true)).toEqual({
      state: "unknown",
      reason: "public-holiday",
    });
  });

  it("is closed for good when no day has hours", () => {
    expect(hoursStatus(week("closed"), at(SU, 12), false)).toEqual({
      state: "closed",
      opensAt: null,
    });
  });
});
