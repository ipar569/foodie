import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/links";

export default function robots(): MetadataRoute.Robots {
  return {
    // Search results are endless thin pages; the API isn't for crawlers.
    rules: { userAgent: "*", allow: "/", disallow: ["/search", "/api/"] },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
