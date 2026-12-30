import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { addKeepNames } from "./opennext-patch";

const SAMPLE = `    const result = await build({
        bundle: true,
        minifyIdentifiers: false,
        minifySyntax: projectOpts.minify && !debug,
    });`;

describe("addKeepNames", () => {
  it("adds keepNames after minifyIdentifiers, at the same indent", () => {
    expect(addKeepNames(SAMPLE)).toBe(`    const result = await build({
        bundle: true,
        minifyIdentifiers: false,
        keepNames: true,
        minifySyntax: projectOpts.minify && !debug,
    });`);
  });

  it("leaves a bundle step that already keeps names alone", () => {
    expect(addKeepNames(addKeepNames(SAMPLE)!)).toBeNull();
    expect(addKeepNames(SAMPLE.replace("bundle: true,", "bundle: true, keepNames: true,"))).toBeNull();
  });

  it("fails loudly when the package changed shape", () => {
    expect(() => addKeepNames("build({ bundle: true })")).toThrow(/opennext-patch/);
    expect(() => addKeepNames(`${SAMPLE}\n${SAMPLE}`)).toThrow(/expected one/);
  });

  it("has been applied to the installed package (postinstall)", () => {
    const pkg = createRequire(import.meta.url).resolve("@opennextjs/cloudflare/package.json");
    const file = join(dirname(pkg), "dist", "cli", "build", "bundle-server.js");
    expect(addKeepNames(readFileSync(file, "utf8"))).toBeNull();
  });
});
