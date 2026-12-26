import Link from "next/link";
import { jsonLdText } from "@/lib/place";
import { breadcrumbJsonLd, type Crumb } from "@/lib/seo";

/** The trail to the current page, shown and as schema.org BreadcrumbList. The current page goes last, without a path. */
export function Breadcrumbs({ crumbs, path }: { crumbs: Crumb[]; path: string }) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdText(breadcrumbJsonLd(crumbs, path)) }}
      />
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <ol className="flex flex-wrap gap-1">
          {crumbs.map((c, i) => (
            <li key={`${i}-${c.name}`}>
              {c.path ? (
                <Link href={c.path} className="hover:text-brand">
                  {c.name}
                </Link>
              ) : (
                <span aria-current="page">{c.name}</span>
              )}
              {i < crumbs.length - 1 && <span aria-hidden> › </span>}
            </li>
          ))}
        </ol>
      </nav>
    </>
  );
}
