/**
 * A small parser for the common subset of OpenStreetMap `opening_hours`
 * (https://wiki.openstreetmap.org/wiki/Key:opening_hours/specification).
 *
 * Written in-house: the full `opening_hours` library is LGPL-3.0 and pulls in i18n and
 * sun-position code, and the small MIT alternative is unmaintained.
 *
 * Supported: `24/7`; weekday lists and ranges (`Mo-Fr`, `Mo,We-Sa`, `Su-Th`);
 * times (`07:00-15:00`, `11:30-02:00` past midnight, `10:00-26:00`, `17:00+` open end);
 * several times per day; `;` (later rules replace earlier ones for their days) and
 * `,` between rules (adds to them); `off`/`closed`/`open`; quoted comments (ignored).
 * `PH` rules are recorded but not applied: on public holidays we tell people to check with
 * the venue. Date rules such as `Dec 25 off` are dropped and recorded as exceptions.
 * Anything else (`SH`, `sunrise`, weeks, `||` fallbacks, `unknown`) makes the whole value
 * unparsed, so we show the raw text rather than a guess.
 */

/** Minutes from local midnight. `to` may pass 1440 (closes after midnight); `null` = no closing time given. */
export interface Span {
  from: number;
  to: number | null;
  /** `HH:MM-HH:MM+`: open until `to`, maybe later. */
  openEnd?: true;
}

/** Seven days of spans, Monday first. An empty day is closed. */
export type Week = Span[][];

export interface ParsedHours {
  week: Week;
  /** The value has a `PH` rule; we still say "check with the venue" on public holidays. */
  publicHolidays: boolean;
  /** Date-specific rules (`Dec 25 off`) were dropped. */
  exceptions: boolean;
}

const DAY = ["mo", "tu", "we", "th", "fr", "sa", "su"];
const MONTH = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAY_MINUTES = 1440;

type Tok =
  | { t: "day"; v: number }
  | { t: "ph" }
  | { t: "month" }
  | { t: "num"; v: number }
  | { t: "time"; v: number }
  | { t: "mod"; v: "open" | "off" }
  | { t: "24/7" }
  | { t: "-" | "," | ";" | ":" | "+" };

const TOKEN = /\s+|"[^"]*"|24\/7|(\d{1,2}):(\d{2})|(\d{1,2})(?!\d|:\d)|([A-Za-z]+)|([-–—,;:+])/y;

function tokenize(raw: string): Tok[] | null {
  const out: Tok[] = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < raw.length) {
    const m = TOKEN.exec(raw);
    if (!m) return null;
    const [all, hh, mm, num, word, punct] = m;
    if (/^\s/.test(all) || all.startsWith('"')) continue;
    if (all === "24/7") out.push({ t: "24/7" });
    else if (hh !== undefined) {
      const h = Number(hh);
      const min = Number(mm);
      if (h > 48 || min > 59) return null;
      out.push({ t: "time", v: h * 60 + min });
    } else if (num !== undefined) out.push({ t: "num", v: Number(num) });
    else if (word !== undefined) {
      const w = word.toLowerCase();
      if (DAY.includes(w)) out.push({ t: "day", v: DAY.indexOf(w) });
      else if (w === "ph") out.push({ t: "ph" });
      else if (MONTH.includes(w)) out.push({ t: "month" });
      else if (w === "open") out.push({ t: "mod", v: "open" });
      else if (w === "off" || w === "closed") out.push({ t: "mod", v: "off" });
      else return null; // SH, sunrise, week, unknown, ...
    } else
      out.push({
        t: (punct === "–" || punct === "—" ? "-" : punct) as "-" | "," | ";" | ":" | "+",
      });
  }
  return out;
}

interface Rule {
  days: number[]; // empty with ph = PH only
  ph: boolean;
  dated: boolean;
  spans: Span[] | null; // null = no times given
  off: boolean;
}

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

class Parser {
  i = 0;
  constructor(private toks: Tok[]) {}

  peek(k = 0): Tok | undefined {
    return this.toks[this.i + k];
  }
  is(t: Tok["t"], k = 0) {
    return this.peek(k)?.t === t;
  }
  done() {
    return this.i >= this.toks.length;
  }

  rule(): Rule | null {
    const start = this.i;
    const rule: Rule = {
      days: ALL_DAYS,
      ph: false,
      dated: false,
      spans: null,
      off: false,
    };

    if (this.is("24/7")) {
      this.i++;
      rule.spans = [{ from: 0, to: DAY_MINUTES }];
      return this.ruleEnd() ? rule : null;
    }

    // Date selector: `Dec 25`, `Dec 25,26,Jan 01,02:`, `Dec 24-26`.
    if (this.is("month")) {
      rule.dated = true;
      while (this.is("month") || this.is("num")) {
        if (this.is("month")) this.i++;
        if (!this.is("num")) return null;
        this.i++;
        if (this.is("-") && this.is("num", 1)) this.i += 2;
        if (this.is(",") && (this.is("num", 1) || this.is("month", 1))) this.i++;
        else break;
      }
      if (this.is(":")) this.i++;
    }

    // Weekday selector.
    if (this.is("day") || this.is("ph")) {
      const days = new Set<number>();
      for (;;) {
        const tok = this.peek()!;
        if (tok.t === "ph") {
          rule.ph = true;
          this.i++;
        } else if (tok.t === "day") {
          this.i++;
          let end = tok.v;
          if (this.is("-")) {
            const next = this.peek(1);
            if (next?.t !== "day") return null;
            end = next.v;
            this.i += 2;
          }
          for (let d = tok.v; ; d = (d + 1) % 7) {
            days.add(d);
            if (d === end) break;
          }
        } else return null;
        if (this.is(",") && (this.is("day", 1) || this.is("ph", 1))) this.i++;
        else break;
      }
      rule.days = [...days].sort();
      if (this.is(":")) this.i++; // common mistake: `Mo-Fr: 09:00-17:00`
    }

    // Times.
    if (this.is("time")) {
      rule.spans = [];
      for (;;) {
        const from = (this.peek() as { v: number }).v;
        this.i++;
        let span: Span;
        if (this.is("-") && this.is("time", 1)) {
          let to = (this.peek(1) as { v: number }).v;
          this.i += 2;
          if (to <= from) to += DAY_MINUTES;
          span = { from, to };
          if (this.is("+")) {
            span.openEnd = true;
            this.i++;
          }
        } else if (this.is("+")) {
          span = { from, to: null };
          this.i++;
        } else return null; // a bare time
        if (from >= DAY_MINUTES || (span.to !== null && span.to > 2 * DAY_MINUTES)) return null;
        rule.spans.push(span);
        if (this.is(",") && this.is("time", 1)) this.i++;
        else break;
      }
    }

    if (this.is("mod")) {
      rule.off = (this.peek() as { v: string }).v === "off";
      this.i++;
    }

    if (this.i === start) return null;
    return this.ruleEnd() ? rule : null;
  }

  private ruleEnd() {
    return this.done() || this.is(";") || this.is(",");
  }
}

function normaliseDay(spans: Span[]): Span[] {
  const sorted = [...spans].sort((a, b) => a.from - b.from);
  const out: Span[] = [];
  for (const s of sorted) {
    const last = out.at(-1);
    if (last && last.to !== null && s.to !== null && s.from <= last.to) {
      if (s.to > last.to) {
        last.to = s.to;
        if (s.openEnd) last.openEnd = true;
        else delete last.openEnd;
      }
    } else out.push({ ...s });
  }
  return out;
}

/** Parse an OSM `opening_hours` value; `null` when it uses anything outside the supported subset. */
export function parseOpeningHours(raw: string): ParsedHours | null {
  const toks = tokenize(raw.trim());
  if (!toks || toks.length === 0) return null;

  const p = new Parser(toks);
  const week: Week = ALL_DAYS.map(() => []);
  let publicHolidays = false;
  let exceptions = false;
  let applied = false;
  let additive = false;

  while (!p.done()) {
    const rule = p.rule();
    if (!rule) return null;
    if (rule.ph) publicHolidays = true;
    if (rule.dated) exceptions = true;
    else if (rule.days.length > 0) {
      applied = true;
      for (const d of rule.days) {
        if (rule.off) week[d] = [];
        else {
          const spans = rule.spans ?? [{ from: 0, to: DAY_MINUTES }];
          week[d] = additive ? [...week[d], ...spans] : spans.map((s) => ({ ...s }));
        }
      }
    }
    if (p.done()) break;
    additive = p.is(",");
    p.i++; // `;` or `,`
  }

  if (!applied) return null; // only comments, PH or date rules: nothing to go on
  return { week: week.map(normaliseDay), publicHolidays, exceptions };
}
