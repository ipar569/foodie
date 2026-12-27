/**
 * The home page's widgets for each city, in the order they appear (M1-12). Change the order or
 * the set here; no code changes needed. Cities not listed get DEFAULT_HOME_WIDGETS.
 * Widgets are drawn by src/components/home/HomeWidget.tsx.
 */
export const WIDGET_IDS = ["editorial-lists", "top-places", "new-openings"] as const;
export type WidgetId = (typeof WIDGET_IDS)[number];

export const DEFAULT_HOME_WIDGETS: WidgetId[] = ["editorial-lists", "top-places", "new-openings"];

/** Keyed `<country>/<city>`. */
export const HOME_WIDGETS: Record<string, WidgetId[]> = {
  "nz/auckland": ["editorial-lists", "top-places", "new-openings"],
  "nz/wellington": ["top-places", "editorial-lists", "new-openings"],
  "nz/christchurch": ["top-places", "editorial-lists", "new-openings"],
};
