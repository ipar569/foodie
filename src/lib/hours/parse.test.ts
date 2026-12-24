import { describe, expect, it } from "vitest";
import { parseOpeningHours, type Week } from "./parse";

const h = (hh: number, mm = 0) => hh * 60 + mm;
const week = (raw: string): Week => {
  const parsed = parseOpeningHours(raw);
  if (!parsed) throw new Error(`did not parse: ${raw}`);
  return parsed.week;
};
const MO = 0,
  TU = 1,
  WE = 2,
  TH = 3,
  FR = 4,
  SA = 5,
  SU = 6;

describe("parseOpeningHours", () => {
  it("parses one range for every day", () => {
    const w = week("Mo-Su 11:00-21:00");
    expect(w).toHaveLength(7);
    for (const day of w) expect(day).toEqual([{ from: h(11), to: h(21) }]);
  });

  it("parses 24/7", () => {
    expect(week("24/7")[WE]).toEqual([{ from: 0, to: 1440 }]);
  });

  it("applies later ; rules to their days", () => {
    const w = week("Mo-Fr 07:00-15:00; Sa-Su 08:00-15:00");
    expect(w[FR]).toEqual([{ from: h(7), to: h(15) }]);
    expect(w[SA]).toEqual([{ from: h(8), to: h(15) }]);
  });

  it("closes days marked off or missing", () => {
    const w = week("Mo off; Tu-Sa 12:00-21:00");
    expect(w[MO]).toEqual([]);
    expect(w[TU]).toEqual([{ from: h(12), to: h(21) }]);
    expect(w[SU]).toEqual([]);
    expect(week("Mo-Su 10:00-22:00; We closed")[WE]).toEqual([]);
  });

  it("parses weekday lists and ranges that wrap past Sunday", () => {
    const w = week("Mo, We-Sa 10:00-20:00; Su-Tu 11:00-14:00");
    expect(w[MO]).toEqual([{ from: h(11), to: h(14) }]); // Su-Tu replaced Monday
    expect(w[TU]).toEqual([{ from: h(11), to: h(14) }]);
    expect(w[WE]).toEqual([{ from: h(10), to: h(20) }]);
    expect(w[SU]).toEqual([{ from: h(11), to: h(14) }]);
  });

  it("parses split days", () => {
    expect(week("Mo-Su 11:00-15:00, 17:00-22:00")[TH]).toEqual([
      { from: h(11), to: h(15) },
      { from: h(17), to: h(22) },
    ]);
  });

  it("adds , rules to earlier ones instead of replacing them", () => {
    const w = week("Mo-Sa 11:30-14:30, Mo-Su 17:00-22:00");
    expect(w[MO]).toEqual([
      { from: h(11, 30), to: h(14, 30) },
      { from: h(17), to: h(22) },
    ]);
    expect(w[SU]).toEqual([{ from: h(17), to: h(22) }]);
    // Overlapping additions merge.
    expect(week("Mo-Su 10:00-23:00, Fr,Sa 10:00-24:00")[FR]).toEqual([{ from: h(10), to: h(24) }]);
  });

  it("keeps closing times after midnight on the day they start", () => {
    expect(week("Su-Th 11:30-02:00")[SU]).toEqual([{ from: h(11, 30), to: h(26) }]);
    expect(week("Mo-Sa 10:00-26:00")[MO]).toEqual([{ from: h(10), to: h(26) }]);
    expect(week("Mo-Su 11:00-00:00")[MO]).toEqual([{ from: h(11), to: h(24) }]);
  });

  it("parses open-ended times", () => {
    expect(week("Mo-Su 17:00+")[MO]).toEqual([{ from: h(17), to: null }]);
    expect(week("Fr 11:00-23:00+")[FR]).toEqual([{ from: h(11), to: h(23), openEnd: true }]);
    expect(week("12:00+")[TU]).toEqual([{ from: h(12), to: null }]); // no weekdays: every day
  });

  it("tolerates spaces, en dashes and a colon after the weekdays", () => {
    expect(week("Mo-Fr 08:00 - 16:00")[MO]).toEqual([{ from: h(8), to: h(16) }]);
    expect(week("Mo-Fr 08:00–16:00")[MO]).toEqual([{ from: h(8), to: h(16) }]);
    expect(week("Mo-Fr: 09:00-17:00")[MO]).toEqual([{ from: h(9), to: h(17) }]);
    expect(week("Mo-Su 11:30-14:30 , 16:30-22:00")[MO]).toHaveLength(2);
  });

  it("records PH rules without applying them", () => {
    const parsed = parseOpeningHours("Mo-Fr 09:00-17:00; Sa,Su,PH 10:00-16:00; PH off");
    expect(parsed?.publicHolidays).toBe(true);
    expect(parsed?.week[SA]).toEqual([{ from: h(10), to: h(16) }]);
    expect(parsed?.week[MO]).toEqual([{ from: h(9), to: h(17) }]);
  });

  it("drops date rules and records them as exceptions", () => {
    const parsed = parseOpeningHours("Su-Th,PH 08:30-22:00; Fr,Sa 08:30-23:00; Dec 25,26,Jan 01,02: off");
    expect(parsed?.exceptions).toBe(true);
    expect(parsed?.week[FR]).toEqual([{ from: h(8, 30), to: h(23) }]);
  });

  it("ignores quoted comments", () => {
    expect(week('Mo-Sa 12:00-21:30; Su 16:00-21:30; PH open "Open from 16:00-21:30"')[SU]).toEqual([
      { from: h(16), to: h(21, 30) },
    ]);
  });

  it("treats a weekday selector alone as open all day, and closed as closed every day", () => {
    expect(week("Mo-Su")[MO]).toEqual([{ from: 0, to: 1440 }]);
    expect(week("closed").every((d) => d.length === 0)).toBe(true);
  });

  it.each([
    "",
    '"most days are early to late"',
    "sunrise-sunset",
    "Mo-Su 09:00-22:00 || 24/7",
    "Mo-Fr 09:00-17:00; SH off",
    "Jan Mo[1] off; Mo-Fr 09:00-17:00",
    "Mo-Fr 09:00",
    "Mo-Fr 25:00-26:00",
    "Mo-Fr 09:61-17:00",
    "Monday 9-5",
    "PH off",
    "Dec 25 off",
  ])("returns null for unsupported or empty values: %j", (raw) => {
    expect(parseOpeningHours(raw)).toBeNull();
  });
});
