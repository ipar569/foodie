import type { Span, Week } from "./parse";
import type { HoursStatus } from "./status";

export const PUBLIC_HOLIDAY_NOTE = "Public holidays: check with the venue";

const timeFormats = new Map<string, Intl.DateTimeFormat>();
const dayFormats = new Map<string, Intl.DateTimeFormat>();

/** `minute` from midnight as a local clock time, e.g. "5:30 pm" in en-NZ. */
export function formatTime(minute: number, locale: string): string {
  let f = timeFormats.get(locale);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, {
      hour: "numeric",
      minute: "2-digit",
      timeZone: "UTC",
    });
    timeFormats.set(locale, f);
  }
  return f.format(Date.UTC(2000, 0, 1, 0, minute % 1440));
}

/** Short weekday name, 0 = Monday. */
export function formatDay(day: number, locale: string): string {
  let f = dayFormats.get(locale);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
    dayFormats.set(locale, f);
  }
  return f.format(Date.UTC(2024, 0, 1 + day)); // 1 Jan 2024 was a Monday
}

function formatSpan(s: Span, locale: string): string {
  if (s.to === null) return `from ${formatTime(s.from, locale)}`;
  if (s.from === 0 && s.to === 1440) return "Open 24 hours";
  const range = `${formatTime(s.from, locale)}–${formatTime(s.to, locale)}`;
  return s.openEnd ? `${range} or later` : range;
}

export interface HoursLine {
  days: string;
  times: string;
}

/** A week as lines, consecutive days with the same hours grouped: "Mon–Fri", "7:00 am–3:00 pm". */
export function weekLines(week: Week, locale: string): HoursLine[] {
  const text = week.map((spans) =>
    spans.length === 0 ? "Closed" : spans.map((s) => formatSpan(s, locale)).join(", "),
  );
  const lines: HoursLine[] = [];
  for (let start = 0; start < 7;) {
    let end = start;
    while (end + 1 < 7 && text[end + 1] === text[start]) end++;
    const days =
      start === end ? formatDay(start, locale) : `${formatDay(start, locale)}–${formatDay(end, locale)}`;
    lines.push({ days, times: text[start] });
    start = end + 1;
  }
  return lines;
}

/** One line for a place list or page header. */
export function statusText(status: HoursStatus, locale: string): string {
  switch (status.state) {
    case "open":
      return status.closesAt === null
        ? "Open now"
        : `Open now · closes ${formatTime(status.closesAt, locale)}`;
    case "closed": {
      const o = status.opensAt;
      if (!o) return "Closed";
      const when = o.inDays === 0 ? "" : o.inDays === 1 ? "tomorrow " : `${formatDay(o.day, locale)} `;
      return `Closed · opens ${when}${formatTime(o.minute, locale)}`;
    }
    case "unknown":
      return status.reason === "public-holiday"
        ? "Public holiday: check with the venue"
        : "May be open late: check with the venue";
  }
}
