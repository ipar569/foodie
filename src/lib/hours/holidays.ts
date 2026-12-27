/**
 * Public holidays, so "open now" can say "check with the venue" instead of guessing.
 *
 * New Zealand (Employment NZ, "Public holidays and anniversary dates"):
 * - Fixed: 1 and 2 January, Waitangi Day 6 February, Anzac Day 25 April, 25 and 26 December.
 *   When one falls on a weekend it is observed on the next Monday (or Tuesday) by people who
 *   don't work that weekend day ("Mondayisation"). Venues differ, so both days count.
 * - Good Friday and Easter Monday; King's Birthday, first Monday in June; Labour Day,
 *   fourth Monday in October; Matariki, a Friday set by law for each year (table below).
 * - Regional anniversary days, observed on a weekday: Auckland, the Monday nearest 29 January;
 *   Wellington, the Monday nearest 22 January; Canterbury (Christchurch), Show Day, "the second
 *   Friday after the first Tuesday in November".
 */

/** `YYYY-MM-DD` */
export type IsoDate = string;

/**
 * Matariki dates from the schedule of Te Kāhui o Matariki Public Holiday Act 2022
 * (2025–2027 checked against Employment NZ). A unit test fails two years before the table
 * runs out, so extend it from the Act's schedule when that happens.
 */
export const MATARIKI: Record<number, IsoDate> = {
  2022: "2022-06-24",
  2023: "2023-07-14",
  2024: "2024-06-28",
  2025: "2025-06-20",
  2026: "2026-07-10",
  2027: "2027-06-25",
  2028: "2028-07-14",
  2029: "2029-07-06",
  2030: "2030-06-21",
  2031: "2031-07-11",
  2032: "2032-07-02",
  2033: "2033-06-24",
  2034: "2034-07-07",
  2035: "2035-06-29",
};

const DAY_MS = 86_400_000;

const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));
const addDays = (date: Date, n: number) => new Date(date.getTime() + n * DAY_MS);
const iso = (date: Date): IsoDate => date.toISOString().slice(0, 10);
/** 0 = Monday ... 6 = Sunday */
const weekday = (date: Date) => (date.getUTCDay() + 6) % 7;

/** Easter Sunday (Gregorian), the anonymous algorithm. */
export function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return utc(year, month, day);
}

/** The `n`th Monday of a month (1-based). */
function nthMonday(year: number, month: number, n: number): Date {
  const first = utc(year, month, 1);
  return addDays(first, ((7 - weekday(first)) % 7) + (n - 1) * 7);
}

/** The Monday nearest a date (a Friday goes forward, a Thursday back). */
function nearestMonday(date: Date): Date {
  const back = weekday(date);
  return back <= 3 ? addDays(date, -back) : addDays(date, 7 - back);
}

/** Canterbury Anniversary (Christchurch Show Day): the second Friday after the first Tuesday in November. */
function christchurchShowDay(year: number): Date {
  const first = utc(year, 11, 1);
  const firstTuesday = addDays(first, (1 - weekday(first) + 7) % 7);
  return addDays(firstTuesday, 10);
}

/** A single holiday and, if on a weekend, the Monday it may move to. */
function single(date: Date): Date[] {
  const w = weekday(date);
  if (w === 5) return [date, addDays(date, 2)];
  if (w === 6) return [date, addDays(date, 1)];
  return [date];
}

/** Two holidays on consecutive days (25/26 December, 1/2 January). */
function pair(first: Date): Date[] {
  const second = addDays(first, 1);
  switch (weekday(first)) {
    case 4: // Fri + Sat: Saturday's moves to Monday
      return [first, second, addDays(first, 3)];
    case 5: // Sat + Sun: Monday and Tuesday
      return [first, second, addDays(first, 2), addDays(first, 3)];
    case 6: // Sun + Mon: Sunday's moves to Tuesday
      return [first, second, addDays(first, 2)];
    default:
      return [first, second];
  }
}

/** Regional anniversary days by city slug. Add each city as it goes live (M1-14). */
export const NZ_ANNIVERSARY: Record<string, (year: number) => Date> = {
  auckland: (year) => nearestMonday(utc(year, 1, 29)),
  wellington: (year) => nearestMonday(utc(year, 1, 22)),
  christchurch: christchurchShowDay,
};

export function nzPublicHolidays(year: number, city?: string): Set<IsoDate> {
  const easter = easterSunday(year);
  const dates: Date[] = [
    ...pair(utc(year, 1, 1)),
    ...single(utc(year, 2, 6)),
    addDays(easter, -2),
    addDays(easter, 1),
    ...single(utc(year, 4, 25)),
    nthMonday(year, 6, 1),
    nthMonday(year, 10, 4),
    ...pair(utc(year, 12, 25)),
  ];
  const anniversary = city ? NZ_ANNIVERSARY[city] : undefined;
  if (anniversary) dates.push(anniversary(year));
  const out = new Set(dates.map(iso));
  if (MATARIKI[year]) out.add(MATARIKI[year]);
  return out;
}

const cache = new Map<string, Set<IsoDate>>();

/** Whether a local date is (or may be observed as) a public holiday in a city. Unknown countries: never. */
export function isPublicHoliday(country: string, city: string, date: IsoDate): boolean {
  if (country !== "nz") return false;
  const year = Number(date.slice(0, 4));
  const key = `${country}/${city}/${year}`;
  let set = cache.get(key);
  if (!set) {
    set = nzPublicHolidays(year, city);
    cache.set(key, set);
  }
  return set.has(date);
}
