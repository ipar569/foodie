import { describe, expect, it } from "vitest";
import { cleanQuery, hasWords, MAX_QUERY_LENGTH } from "./query";

describe("cleanQuery", () => {
  it("keeps letters with macrons, digits, apostrophes, hyphens and ampersands", () => {
    expect(cleanQuery("  Māngere  ")).toBe("Māngere");
    expect(cleanQuery("Bob's fish & chips")).toBe("Bob's fish & chips");
    expect(cleanQuery("k-pop 24/7")).toBe("k-pop 24 7");
  });

  it("removes LIKE wildcards, tsquery operators and other symbols", () => {
    expect(cleanQuery("ra%me_n")).toBe("ra me n");
    expect(cleanQuery("ramen:* | !sushi (x) <-> y")).toBe("ramen sushi x - y");
    expect(cleanQuery("\\ramen'; drop table place; --")).toBe("ramen' drop table place --");
  });

  it("collapses whitespace and caps the length", () => {
    expect(cleanQuery("ramen\t\n  ya")).toBe("ramen ya");
    expect(cleanQuery("a".repeat(500))).toHaveLength(MAX_QUERY_LENGTH);
  });

  it("composes a decomposed macron so it matches the stored name", () => {
    expect(cleanQuery("Ma\u0304ngere")).toBe("Māngere");
  });

  it("returns an empty string for anything that is not text", () => {
    expect(cleanQuery(undefined)).toBe("");
    expect(cleanQuery(["ramen"])).toBe("");
    expect(cleanQuery("%%%")).toBe("");
  });
});

describe("hasWords", () => {
  it("is true when there is a letter or digit, accented or not", () => {
    expect(hasWords("ramen")).toBe(true);
    expect(hasWords("ā")).toBe(true);
    expect(hasWords("24")).toBe(true);
  });

  it("is false for empty text and punctuation only", () => {
    expect(hasWords("")).toBe(false);
    expect(hasWords("- & '")).toBe(false);
  });
});
