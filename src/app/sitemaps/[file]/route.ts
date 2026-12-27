import { EDITORIAL_LISTS } from "@/lib/editorial/lists";
import { hasDatabase } from "@/lib/queries/city";
import { listBrowseEntries, listSitemapPlaces } from "@/lib/queries/sitemap";
import {
  browseEntryPath,
  editorialPagePaths,
  parseSitemapFile,
  staticPagePaths,
  urlsetXml,
  type SitemapUrl,
} from "@/lib/sitemap";

/** A sitemap chunk: `pages.xml` or `places-<n>.xml`. See src/lib/sitemap.ts. */
export async function GET(_request: Request, { params }: RouteContext<"/sitemaps/[file]">) {
  const file = parseSitemapFile((await params).file);
  if (!file) return notFound();

  let urls: SitemapUrl[];
  if (file.kind === "pages") {
    const browse = hasDatabase() ? await listBrowseEntries() : [];
    urls = [...staticPagePaths(), ...editorialPagePaths(EDITORIAL_LISTS), ...browse.map(browseEntryPath)].map(
      (path) => ({ path }),
    );
  } else {
    urls = hasDatabase() ? await listSitemapPlaces(file.chunk) : [];
    if (urls.length === 0) return notFound();
  }
  return new Response(urlsetXml(urls), {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}

const notFound = () => new Response("Not found", { status: 404 });
