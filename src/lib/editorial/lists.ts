/**
 * The editorial lists, bundled at build time. Add a list by writing content/lists/<slug>.json
 * and importing it here; a unit test fails if a file in content/lists is not registered, and
 * the build fails if any list is malformed (loadLists throws).
 */
import { loadLists } from ".";
import aucklandInnerCityBakeries from "../../../content/lists/auckland-inner-city-bakeries.json";
import aucklandRamen from "../../../content/lists/auckland-ramen.json";

export const LIST_FILES: Record<string, unknown> = {
  "auckland-inner-city-bakeries.json": aucklandInnerCityBakeries,
  "auckland-ramen.json": aucklandRamen,
};

export const EDITORIAL_LISTS = loadLists(LIST_FILES);
