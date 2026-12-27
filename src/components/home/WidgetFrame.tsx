/**
 * A home page widget's card and its place list, shared by the server widgets (./HomeWidget.tsx)
 * and the client one (../NearYou.tsx). No server-only imports, so both can use it.
 */
import Link from "next/link";
import type { ReactNode } from "react";
import { placeHref } from "@/lib/links";

export function Widget({
  title,
  more,
  children,
}: {
  title: string;
  more?: { href: string; label: string };
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-line p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold text-ink">{title}</h2>
        {more && (
          <Link href={more.href} className="shrink-0 text-sm text-brand hover:underline">
            {more.label}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

export type WidgetRow = { shortId: string; slug: string; name: string; suburb: string | null };

export function PlaceList<T extends WidgetRow>({ rows, aside }: { rows: T[]; aside?: (r: T) => ReactNode }) {
  return (
    <ol className="mt-3 divide-y divide-line">
      {rows.map((r) => (
        <li key={r.shortId} className="flex items-baseline justify-between gap-3 py-2">
          <span className="min-w-0">
            <Link href={placeHref(r)} className="block truncate font-medium text-ink hover:text-brand">
              {r.name}
            </Link>
            {r.suburb && <span className="block truncate text-sm text-muted">{r.suburb}</span>}
          </span>
          {aside?.(r)}
        </li>
      ))}
    </ol>
  );
}

/** A place's score, or nothing when it has none yet. */
export const ScoreBadge = ({ score }: { score: number | null }) =>
  score != null ? <span className="font-bold text-brand">{score.toFixed(2)}</span> : null;
