/**
 * Per-file setup for integration tests. Query modules use Next's `"use cache"` with
 * cacheLife/cacheTag, which only work inside a Next server; outside it they are no-ops
 * here, so tests always hit the database.
 */
import { vi } from "vitest";

vi.mock("next/cache", () => ({
  cacheLife: () => {},
  cacheTag: () => {},
}));
