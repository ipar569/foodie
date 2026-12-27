/**
 * Page metadata and breadcrumbs, so every page describes itself the same way to search engines
 * and link previews.
 */
import type { Metadata } from "next";
import { absoluteUrl } from "@/lib/links";

export const SITE_NAME = "Foodie";

/** The site-wide link-preview image (src/app/opengraph-image.tsx). */
export const DEFAULT_OG_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: "Foodie: find the best food, dish by dish",
};

export interface PageMeta {
  title: string;
  description: string;
  /** The page's own path: its canonical URL and link-preview URL. */
  path: string;
  /** The page has its own opengraph-image file; leave the image to it. */
  ownImage?: boolean;
  /** Keep the page out of search results (thin pages, such as a filter with no places). */
  noindex?: boolean;
}

export function pageMetadata({ title, description, path, ownImage, noindex }: PageMeta): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    // Metadata merges shallowly: a page that sets openGraph loses the layout's image unless it
    // names one, or has its own image file.
    openGraph: {
      title,
      description,
      url: path,
      siteName: SITE_NAME,
      type: "website",
      ...(ownImage ? {} : { images: [DEFAULT_OG_IMAGE] }),
    },
    twitter: { card: "summary_large_image", title, description },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
  };
}

export interface Crumb {
  name: string;
  /** Omit for the current page. */
  path?: string;
}

/** schema.org BreadcrumbList for a trail of pages; the current page goes last, with its own path. */
export function breadcrumbJsonLd(crumbs: Crumb[], currentPath: string) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: absoluteUrl(c.path ?? currentPath),
    })),
  };
}

/** Paths crawlers skip: search results are endless thin pages, /near has nothing without the
 * visitor's position, and the API isn't for crawlers. */
const DISALLOW = ["/search", "/near", "/api/"];

/**
 * robots.txt rules. With SITE_NOINDEX=1 at build time (the workers.dev preview) the whole site is
 * off limits, so the preview never competes with the real domain in search results.
 */
export function robotsRules(noindex = process.env.SITE_NOINDEX === "1") {
  return noindex ? { userAgent: "*", disallow: "/" } : { userAgent: "*", allow: "/", disallow: DISALLOW };
}
