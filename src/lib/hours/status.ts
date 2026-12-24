import type { Week } from "./parse";

export interface LocalTime {
  /** `YYYY-MM-DD` in the city's time zone. */
  date: string;
  /** 0 = Monday ... 6 = Sunday */
  day: number;
  /** Minutes from local midnight. */
  minute: number;
}

const formatters = new Map<string, Intl.DateTimeFormat>();
const WEEKDAY: Record<string, number> = {
  Mon: 0,
  Tue: 1,
  Wed: 2,
  Thu: 3,
  Fri: 4,
  Sat: 5,
  Sun: 6,
};

/** The wall-clock time in a time zone (e.g. the city's `Pacific/Auckland`). */
export function localTime(now: Date, timeZone: string): LocalTime {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    formatters.set(timeZone, f);
  }
  const p = Object.fromEntries(f.formatToParts(now).map((x) => [x.type, x.value]));
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    day: WEEKDAY[p.weekday],
    minute: Number(p.hour) * 60 + Number(p.minute),
  };
}

export type HoursStatus =
  /** `closesAt`: minutes from midnight (0–1439) in local time, `null` when no closing time is listed. */
  | { state: "open"; closesAt: number | null }
  /** `opensAt.day`: 0 = Monday; `inDays`: 0 today, 1 tomorrow ... `null` when it never opens. */
  | {
      state: "closed";
      opensAt: { inDays: number; day: number; minute: number } | null;
    }
  /** Public holiday, or past the listed time of an open-ended `22:00+`. */
  | { state: "unknown"; reason: "public-holiday" | "late" };

const DAY = 1440;
/** How long after midnight an open-ended `22:00+` or `20:00-02:00+` may still be open. */
const LATE_UNTIL = 6 * 60;

/**
 * Open, closed or "check with the venue" at a local time. On public holidays we never
 * guess, even when the OSM value has a `PH` rule: venues change holiday hours often.
 * Past the listed time of an open-ended span we don't guess either, until 06:00.
 */
export function hoursStatus(week: Week, at: LocalTime, isHoliday: boolean): HoursStatus {
  if (isHoliday) return { state: "unknown", reason: "public-holiday" };
  const { day, minute } = at;

  let late = false;
  const yesterday = week[(day + 6) % 7];
  for (const s of yesterday) {
    if (s.to === null) continue;
    if (s.to > DAY && minute + DAY < s.to) return { state: "open", closesAt: s.to - DAY };
    if (s.openEnd && minute < LATE_UNTIL) late = true;
  }

  for (const s of week[day]) {
    if (minute < s.from) continue;
    if (s.to === null) return { state: "open", closesAt: null };
    if (minute < s.to) return { state: "open", closesAt: s.to % DAY };
    if (s.openEnd) late = true;
  }
  if (late) return { state: "unknown", reason: "late" };

  for (let inDays = 0; inDays <= 7; inDays++) {
    const d = (day + inDays) % 7;
    const next = week[d].find((s) => inDays > 0 || s.from > minute);
    if (next)
      return {
        state: "closed",
        opensAt: { inDays, day: d, minute: next.from },
      };
  }
  return { state: "closed", opensAt: null };
}
