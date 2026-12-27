import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/links";

export default function robots(): MetadataRoute.Robots {
  return {
    // Search results are endless thin pages; /near has nothing without the visitor's position;
    // the API isn't for crawlers.
    rules: { userAgent: "*", allow: "/", disallow: ["/search", "/near", "/api/"] },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
