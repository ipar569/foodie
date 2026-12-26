"use client"; // Error boundaries must be Client Components.

/**
 * Last resort, when the root layout itself fails. It replaces the whole document, so it brings
 * its own <html>, <body>, title and styles, and keeps to plain markup that can't fail again.
 */
import { useEffect } from "react";
import "./globals.css";

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center px-4">
        <title>Something went wrong | Foodie</title>
        <main className="max-w-md text-center">
          <h1 className="text-3xl font-bold tracking-tight text-ink">Something went wrong</h1>
          <p className="mt-3 text-body">Foodie couldn&apos;t load. Please try again in a moment.</p>
          <button
            type="button"
            onClick={() => retry()}
            className="mt-6 rounded-full bg-brand px-4 py-2 font-medium text-white hover:bg-brand-strong"
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
