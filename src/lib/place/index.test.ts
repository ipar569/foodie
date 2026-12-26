import { describe, expect, it } from "vitest";
import { parseOpeningHours } from "@/lib/hours";
import {
  distanceText,
  jsonLdText,
  openingHoursSpecification,
  placeJsonLd,
  priceText,
  safeWebsite,
  schemaType,
  websiteText,
  type JsonLdPlace,
} from ".";

const week = (raw: string) => parseOpeningHours(raw)!.week;

describe("display text", () => {
  it("shows price levels 1-4 as dollar signs", () => {
    expect(priceText(1)).toBe("$");
    expect(priceText(4)).toBe("$$$$");
    expect(priceText(null)).toBeNull();
    expect(priceText(0)).toBeNull();
    expect(priceText(5)).toBeNull();
  });

  it("shows distances in metres, then kilometres", () => {
    expect(distanceText(0)).toBe("0 m");
    expect(distanceText(347)).toBe("350 m");
    expect(distanceText(1240)).toBe("1.2 km");
  });

  it("shortens websites and keeps only http(s) links", () => {
    expect(websiteText("https://www.ramen.example/")).toBe("ramen.example");
    expect(websiteText("http://cafe.example/menu")).toBe("cafe.example/menu");
    expect(safeWebsite("https://ramen.example")).toBe("https://ramen.example/");
    expect(safeWebsite("javascript:alert(1)")).toBeNull();
    expect(safeWebsite("ramen.example")).toBeNull();
    expect(safeWebsite(null)).toBeNull();
  });
});

describe("openingHoursSpecification", () => {
  it("lists each day's spans", () => {
    const spec = openingHoursSpecification(week("Mo-Fr 07:00-15:00"));
    expect(spec).toHaveLength(5);
    expect(spec[0]).toEqual({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: "https://schema.org/Monday",
      opens: "07:00",
      closes: "15:00",
    });
  });

  it("closes past midnight on the next day's clock", () => {
    expect(openingHoursSpecification(week("Sa 18:00-02:00"))).toEqual([
      expect.objectContaining({ dayOfWeek: "https://schema.org/Saturday", opens: "18:00", closes: "02:00" }),
    ]);
  });

  it("writes 24 hours as 00:00-23:59 and leaves out spans with no closing time", () => {
    const spec = openingHoursSpecification(week("24/7"));
    expect(spec).toHaveLength(7);
    expect(spec[6]).toMatchObject({
      dayOfWeek: "https://schema.org/Sunday",
      opens: "00:00",
      closes: "23:59",
    });
    expect(openingHoursSpecification(week("Fr 22:00+"))).toEqual([]);
  });
});

describe("placeJsonLd", () => {
  const base: JsonLdPlace = {
    name: "Ramen Ya",
    url: "https://foodie.example/place/ramen-ya-ab12",
    venueTypes: [{ slug: "restaurant" }],
    cuisines: [{ name: "Japanese" }],
    address: "1 Ponsonby Rd",
    suburb: "Ponsonby",
    city: "Auckland",
    countryCode: "nz",
    lat: -36.85,
    lng: 174.76,
    phone: "+64 9 123 4567",
    website: "https://ramen.example",
    priceLevel: 2,
    week: week("Mo-Su 11:00-21:00"),
  };

  it("describes the place with the facts we hold", () => {
    expect(placeJsonLd(base)).toEqual({
      "@context": "https://schema.org",
      "@type": "Restaurant",
      name: "Ramen Ya",
      url: base.url,
      geo: { "@type": "GeoCoordinates", latitude: -36.85, longitude: 174.76 },
      address: {
        "@type": "PostalAddress",
        streetAddress: "1 Ponsonby Rd",
        addressLocality: "Ponsonby",
        addressRegion: "Auckland",
        addressCountry: "NZ",
      },
      servesCuisine: ["Japanese"],
      telephone: "+64 9 123 4567",
      sameAs: "https://ramen.example/",
      priceRange: "$$",
      openingHoursSpecification: openingHoursSpecification(base.week!),
    });
  });

  it("leaves out what we don't know, and never adds a rating", () => {
    const data = placeJsonLd({
      ...base,
      venueTypes: [],
      cuisines: [],
      address: null,
      phone: null,
      website: "ftp://x",
      priceLevel: null,
      week: null,
    });
    expect(data).toEqual({
      "@context": "https://schema.org",
      "@type": "FoodEstablishment",
      name: "Ramen Ya",
      url: base.url,
      geo: { "@type": "GeoCoordinates", latitude: -36.85, longitude: 174.76 },
    });
    expect(placeJsonLd(base)).not.toHaveProperty("aggregateRating");
  });

  it("uses the city as the locality when there is no suburb", () => {
    expect(placeJsonLd({ ...base, suburb: null }).address).toEqual({
      "@type": "PostalAddress",
      streetAddress: "1 Ponsonby Rd",
      addressLocality: "Auckland",
      addressCountry: "NZ",
    });
  });

  it("picks the most specific schema.org type", () => {
    expect(schemaType(["cafe"])).toBe("CafeOrCoffeeShop");
    expect(schemaType(["takeaway"])).toBe("FastFoodRestaurant");
    expect(schemaType(["food-court"])).toBe("FoodEstablishment");
  });
});

describe("jsonLdText", () => {
  it("escapes < so a name can't close the script tag", () => {
    const text = jsonLdText({ name: "</script><script>alert(1)</script>" });
    expect(text).not.toContain("<");
    expect(JSON.parse(text)).toEqual({ name: "</script><script>alert(1)</script>" });
  });
});
