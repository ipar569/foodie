import { connection } from "next/server";
import { hasDatabase } from "@/lib/queries/city";
import { countSitemapPlaces } from "@/lib/queries/sitemap";
import { sitemapFiles, sitemapIndexXml } from "@/lib/sitemap";

/** The sitemap index: one file of pages, then places in chunks. See src/lib/sitemap.ts. */
export async function GET() {
  // Decide per request (the place count is cached): a build without a database must not freeze an empty index.
  await connection();
  const places = hasDatabase() ? await countSitemapPlaces() : 0;
  const xml = sitemapIndexXml(sitemapFiles(places).map((f) => ({ path: `/sitemaps/${f}` })));
  return new Response(xml, { headers: XML_HEADERS });
}

const XML_HEADERS = {
  "Content-Type": "application/xml; charset=utf-8",
  "Cache-Control": "public, max-age=3600",
};
