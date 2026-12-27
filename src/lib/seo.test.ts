import { afterEach, describe, expect, it, vi } from "vitest";
import { breadcrumbJsonLd, DEFAULT_OG_IMAGE, pageMetadata, robotsRules } from "./seo";

afterEach(() => vi.unstubAllEnvs());

describe("pageMetadata", () => {
  it("sets title, description, canonical URL, link preview and the default image", () => {
    expect(pageMetadata({ title: "T", description: "D", path: "/nz" })).toEqual({
      title: "T",
      description: "D",
      alternates: { canonical: "/nz" },
      openGraph: {
        title: "T",
        description: "D",
        url: "/nz",
        siteName: "Foodie",
        type: "website",
        images: [DEFAULT_OG_IMAGE],
      },
      twitter: { card: "summary_large_image", title: "T", description: "D" },
    });
  });

  it("leaves the image to a page with its own image file", () => {
    expect(
      pageMetadata({ title: "T", description: "D", path: "/p", ownImage: true }).openGraph,
    ).not.toHaveProperty("images");
  });

  it("keeps noindex pages out of search but lets crawlers follow their links", () => {
    expect(pageMetadata({ title: "T", description: "D", path: "/p", noindex: true }).robots).toEqual({
      index: false,
      follow: true,
    });
    expect(pageMetadata({ title: "T", description: "D", path: "/p" })).not.toHaveProperty("robots");
  });
});

describe("breadcrumbJsonLd", () => {
  it("lists the trail with absolute URLs, the current page last", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://foodie.example");
    expect(
      breadcrumbJsonLd(
        [{ name: "Foodie NZ", path: "/nz" }, { name: "Auckland", path: "/nz/auckland" }, { name: "Ramen" }],
        "/nz/auckland/dish/ramen",
      ),
    ).toEqual({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Foodie NZ", item: "https://foodie.example/nz" },
        { "@type": "ListItem", position: 2, name: "Auckland", item: "https://foodie.example/nz/auckland" },
        {
          "@type": "ListItem",
          position: 3,
          name: "Ramen",
          item: "https://foodie.example/nz/auckland/dish/ramen",
        },
      ],
    });
  });
});

describe("robotsRules", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("lets crawlers in except for search, near-you and the API", () => {
    expect(robotsRules(false)).toEqual({
      userAgent: "*",
      allow: "/",
      disallow: ["/search", "/near", "/api/"],
    });
  });

  it("shuts crawlers out of the preview with SITE_NOINDEX=1", () => {
    vi.stubEnv("SITE_NOINDEX", "1");
    expect(robotsRules()).toEqual({ userAgent: "*", disallow: "/" });
    vi.stubEnv("SITE_NOINDEX", "");
    expect(robotsRules().allow).toBe("/");
  });
});
