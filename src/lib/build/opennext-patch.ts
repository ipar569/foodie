/**
 * Work around an @opennextjs/cloudflare bug (1.21.2) that breaks every partly prerendered page
 * on Workers: it bundles the server into one file without esbuild's `keepNames`, so esbuild
 * renames clashing functions (`sc` becomes `sc2`). React checks component names when it resumes
 * a prerendered shell, finds the renamed ones, gives up and renders the dynamic parts in the
 * browser instead, so the server HTML lacks them (a place page has no <h1>).
 * Upstream: opennextjs/opennextjs-cloudflare#1349 (issue), #1541 (fix, unreleased). Remove this
 * patch, its postinstall script and its test once a release has the fix.
 */

/** The esbuild option line we add `keepNames: true` after, in dist/cli/build/bundle-server.js. */
const ANCHOR = "minifyIdentifiers: false,";

/** The patched source, or null when it already keeps names (patched before, or fixed upstream). */
export function addKeepNames(source: string): string | null {
  if (/\bkeepNames\s*:/.test(source)) return null;
  const at = source.indexOf(ANCHOR);
  if (at === -1 || source.indexOf(ANCHOR, at + 1) !== -1) {
    throw new Error(
      `@opennextjs/cloudflare changed: expected one "${ANCHOR}" in bundle-server.js. ` +
        "Check whether the keepNames fix is released, then update or remove src/lib/build/opennext-patch.ts.",
    );
  }
  const lineStart = source.lastIndexOf("\n", at) + 1;
  const indent = source.slice(lineStart, at).match(/^\s*/)?.[0] ?? "";
  const end = at + ANCHOR.length;
  return `${source.slice(0, end)}\n${indent}keepNames: true,${source.slice(end)}`;
}
