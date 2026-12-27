import { describe, expect, it } from "vitest";
import {
  distanceMetres,
  FAR_METRES,
  findMatch,
  nameKey,
  nameSimilarity,
  NEAR_METRES,
  phoneKey,
  websiteKey,
  type Candidate,
} from "./match";

/** A point `metres` north of Wellington's centre. */
const at = (metres: number) => ({ lon: 174.7762, lat: -41.2865 + metres / 111_320 });

const cand = (id: string, name: string, metres: number, over: Partial<Candidate> = {}): Candidate => ({
  id,
  name,
  ...at(metres),
  phone: null,
  website: null,
  ...over,
});
const probe = (name: string, over: Partial<Candidate> = {}) => ({
  name,
  ...at(0),
  phone: null,
  website: null,
  ...over,
});

describe("name comparison", () => {
  it("ignores accents, case, punctuation and filler words", () => {
    expect(nameKey("The Kōura Kitchen & Bar")).toBe("koura");
    expect(nameKey("Café")).toBe("cafe"); // a name that is only filler keeps it
    expect(nameSimilarity("Kōura Kitchen", "Koura")).toBe(1);
    expect(nameSimilarity("Fidel's Cafe", "Fidels")).toBe(1);
  });

  it("scores near names high and different names low", () => {
    expect(nameSimilarity("Midnight Espresso", "Midnite Espresso")).toBeGreaterThan(0.7);
    expect(nameSimilarity("Burger Fuel", "Sushi Bar Ryo")).toBeLessThan(0.2);
    expect(nameSimilarity("", "Anything")).toBe(0);
  });
});

describe("contact keys", () => {
  it("compares phone numbers by digits, with +64 as the trunk 0", () => {
    expect(phoneKey("+64 4 123 4567")).toBe("041234567");
    expect(phoneKey("04-123 4567")).toBe("041234567");
    expect(phoneKey("+64 4 123 4567; +64 21 000 000")).toBe("041234567");
    expect(phoneKey("123")).toBeNull();
    expect(phoneKey(null)).toBeNull();
  });

  it("compares websites by host, ignoring shared hosts", () => {
    expect(websiteKey("https://www.Koura.co.nz/menu")).toBe("koura.co.nz");
    expect(websiteKey("koura.co.nz")).toBe("koura.co.nz");
    expect(websiteKey("https://www.facebook.com/koura")).toBeNull();
    expect(websiteKey("not a url")).toBeNull();
  });
});

describe("findMatch", () => {
  it("measures distance in metres", () => {
    expect(distanceMetres(at(0), at(100))).toBeCloseTo(100, 0);
  });

  it("matches alike names close by", () => {
    expect(findMatch(probe("Koura Kitchen"), [cand("a", "Kōura", NEAR_METRES - 10)])?.id).toBe("a");
    expect(findMatch(probe("Koura Kitchen"), [cand("a", "Kōura", NEAR_METRES + 20)])?.id).toBe("a"); // same name
    expect(
      findMatch(probe("Midnight Espresso"), [cand("a", "Midnite Espresso", NEAR_METRES + 20)]),
    ).toBeNull();
  });

  it("matches a farther place on phone or website, never past FAR_METRES", () => {
    const phone = "+64 4 123 4567";
    expect(
      findMatch(probe("Shop 3", { phone }), [cand("a", "Noodle Canteen", 200, { phone: "04 123 4567" })])?.id,
    ).toBe("a");
    const website = "https://koura.co.nz";
    expect(
      findMatch(probe("K", { website }), [cand("a", "Other", 200, { website: "koura.co.nz/x" })])?.id,
    ).toBe("a");
    expect(findMatch(probe("Kōura"), [cand("a", "Kōura", FAR_METRES + 20)])).toBeNull();
  });

  it("leaves different places next door alone", () => {
    expect(findMatch(probe("Sushi Bar Ryo"), [cand("a", "Burger Fuel", 5)])).toBeNull();
  });

  it("picks the most alike name, then the nearest", () => {
    const cs = [
      cand("far-same", "Kōura", 90),
      cand("near-same", "Koura", 10),
      cand("near-alike", "Kouras Place", 5),
    ];
    expect(findMatch(probe("Kōura"), cs)?.id).toBe("near-same");
  });
});
