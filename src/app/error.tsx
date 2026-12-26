"use client"; // Error boundaries must be Client Components.

/**
 * Shown when a page throws while rendering (a database outage, a bug). The header and footer
 * stay, from the root layout. Server error details never reach the browser in production: only
 * a digest that matches the server log.
 */
import Link from "next/link";
import { useEffect } from "react";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest = error instanceof Error && "digest" in error ? String(error.digest) : null;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
      <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">Something went wrong</h1>
      <p className="mt-3 max-w-xl text-body">
        We couldn&apos;t load this page. It&apos;s usually temporary, so please try again.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => retry()}
          className="rounded-full bg-brand px-4 py-2 font-medium text-white hover:bg-brand-strong"
        >
          Try again
        </button>
        <Link href="/" className="rounded-full border border-line px-4 py-2 text-ink hover:border-orange-400">
          Go to the home page
        </Link>
      </div>
      {digest && <p className="mt-8 text-xs text-muted">Error reference: {digest}</p>}
    </div>
  );
}
