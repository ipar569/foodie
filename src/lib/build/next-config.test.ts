import { parseMaxPostponedStateSize } from "next/dist/shared/lib/size-limit";
import { describe, expect, it } from "vitest";
import nextConfig from "../../../next.config";

/** The most Workers' node:zlib lets inflateSync produce (maxOutputLength). */
const WORKERS_ZLIB_MAX_OUTPUT = 128 * 1024 * 1024;

describe("next.config", () => {
  it("keeps Next's resume data inflate limit within what Workers' zlib accepts", () => {
    // Next allows 5x maxPostponedStateSize when inflating (server/resume-data-cache).
    const bytes = parseMaxPostponedStateSize(nextConfig.experimental?.maxPostponedStateSize);
    expect(bytes).toBeDefined();
    expect(5 * bytes!).toBeLessThanOrEqual(WORKERS_ZLIB_MAX_OUTPUT);
  });
});
