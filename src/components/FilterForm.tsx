"use client";

/**
 * The search page's filters: a plain GET form that works without JavaScript (the Apply button),
 * applied as soon as a filter changes when JavaScript runs. Changing the city clears the other
 * filters, which belong to the old city.
 */
import { useRouter } from "next/navigation";
import type { FormEvent, ReactNode } from "react";

export function FilterForm({ children, className }: { children: ReactNode; className?: string }) {
  const router = useRouter();

  // Client-side navigation, and a URL without the filters left empty.
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const params = new URLSearchParams();
    for (const [k, v] of new FormData(e.currentTarget)) if (typeof v === "string" && v) params.append(k, v);
    router.push(`/search?${params}`);
  }

  function onChange(e: FormEvent<HTMLFormElement>) {
    const form = e.currentTarget;
    const target = e.target as HTMLInputElement | HTMLSelectElement;
    if (target.name === "city") {
      for (const name of ["cuisine", "dish", "suburb"]) {
        const el = form.elements.namedItem(name);
        if (el instanceof HTMLSelectElement) el.value = "";
      }
    }
    form.requestSubmit();
  }

  return (
    <form action="/search" method="get" onChange={onChange} onSubmit={onSubmit} className={className}>
      {children}
    </form>
  );
}
