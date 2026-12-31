import { describe, expect, it } from "vitest";
import { adContent, shouldShowAdAt } from "./AdSlot";

describe("adContent", () => {
  it("shows an ad only with both a client and a slot id", () => {
    expect(adContent("123", "ca-pub-1", false)).toBe("ad");
    expect(adContent("123", "", false)).toBeNull();
    expect(adContent(undefined, "ca-pub-1", false)).toBeNull();
  });

  it("shows placeholders in development only", () => {
    expect(adContent(undefined, "", true)).toBe("placeholder");
    expect(adContent(undefined, "", false)).toBeNull();
  });
});

describe("shouldShowAdAt", () => {
  it("allows one ad per 8 items and two per list", () => {
    const shown = Array.from({ length: 40 }, (_, i) => i).filter((i) => shouldShowAdAt(i));
    expect(shown).toEqual([7, 15]);
  });
});
