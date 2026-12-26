/** Only accept slug-shaped values from the URL; anything else is undefined. */
export const cleanSlug = (v: unknown) =>
  typeof v === "string" && /^[a-z0-9-]{1,60}$/.test(v) ? v : undefined;
