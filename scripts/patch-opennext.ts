/**
 * Runs after `npm ci` / `npm install` (postinstall): adds esbuild's `keepNames` to
 * @opennextjs/cloudflare's server bundle step. Why: src/lib/build/opennext-patch.ts.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { addKeepNames } from "../src/lib/build/opennext-patch";

const require = createRequire(import.meta.url);
const pkg = require.resolve("@opennextjs/cloudflare/package.json");
const file = join(dirname(pkg), "dist", "cli", "build", "bundle-server.js");
const patched = addKeepNames(readFileSync(file, "utf8"));
if (patched === null) {
  console.log("patch-opennext: bundle-server.js already keeps names; nothing to do");
} else {
  writeFileSync(file, patched);
  console.log("patch-opennext: added keepNames to @opennextjs/cloudflare's server bundle");
}
