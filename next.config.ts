import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Next inflates a resumed page's cached data with zlib, allowing 5x this size (500 MB by
    // default). Workers' zlib refuses more than 128 MiB, so resuming a shell for params not
    // prerendered at build failed to parse its cached data and re-ran its queries. Ours are a
    // few KB. Checked in src/lib/build/next-config.test.ts.
    maxPostponedStateSize: "10mb",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
