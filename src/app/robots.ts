import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/links";
import { robotsRules } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return { rules: robotsRules(), sitemap: absoluteUrl("/sitemap.xml") };
}
