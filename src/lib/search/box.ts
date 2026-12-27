/**
 * The search box's logic, kept apart from React so it can be unit tested: turning a
 * suggestions response into grouped options with links, and moving the highlighted option
 * with the keyboard. Used by src/components/SearchBox.tsx; no database access.
 */
import { cuisineHref, dishHref, placeHref, suburbHref, type CityRef } from "@/lib/links";
import type { Suggestions } from ".";

/** Wait this long after the last keystroke before asking for suggestions. */
export const SUGGEST_DEBOUNCE_MS = 120;

export type OptionKind = "dish" | "place" | "cuisine" | "suburb";

export interface Option {
  kind: OptionKind;
  label: string;
  /** Extra context shown beside the label, such as a place's suburb. */
  detail: string | null;
  href: string;
  /** Position across every group, top to bottom: what the arrow keys move through. */
  index: number;
}

export interface OptionGroup {
  kind: OptionKind;
  label: string;
  options: Option[];
}

/** Groups in the order the box shows them (PLAN.md: dishes, places, cuisines, suburbs); empty ones left out. */
export function toGroups(s: Suggestions, city: CityRef): OptionGroup[] {
  const groups: Omit<Option, "index">[][] = [
    s.dishes.map((d) => ({ kind: "dish", label: d.name, detail: null, href: dishHref(city, d.slug) })),
    s.places.map((p) => ({ kind: "place", label: p.name, detail: p.suburb, href: placeHref(p) })),
    s.cuisines.map((c) => ({
      kind: "cuisine",
      label: c.name,
      detail: null,
      href: cuisineHref(city, c.slug),
    })),
    s.suburbs.map((a) => ({ kind: "suburb", label: a.name, detail: null, href: suburbHref(city, a.slug) })),
  ];
  let index = 0;
  return groups
    .filter((g) => g.length > 0)
    .map((g) => ({
      kind: g[0].kind,
      label: GROUP_LABELS[g[0].kind],
      options: g.map((o) => ({ ...o, index: index++ })),
    }));
}

const GROUP_LABELS: Record<OptionKind, string> = {
  dish: "Dishes",
  place: "Places",
  cuisine: "Cuisines",
  suburb: "Suburbs",
};

/**
 * The option highlighted after an arrow key, wrapping at both ends. `active` is -1 when
 * nothing is highlighted: Down then goes to the first option, Up to the last.
 */
export function moveActive(active: number, key: "ArrowDown" | "ArrowUp", count: number): number {
  if (count <= 0) return -1;
  if (key === "ArrowDown") return active < 0 || active >= count - 1 ? 0 : active + 1;
  return active <= 0 || active >= count ? count - 1 : active - 1;
}

/** What a screen reader hears when suggestions arrive. */
export function resultsMessage(count: number): string {
  if (count === 0) return "No suggestions";
  return `${count} suggestion${count === 1 ? "" : "s"}, use the up and down arrows to choose`;
}
