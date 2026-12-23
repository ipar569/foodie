import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// Integration tests use a throwaway `foodie_test` database on the docker compose Postgres
// (the CI service container uses the same URL), never the dev database. Set here so global
// setup (same process) and test workers (via env) agree.
process.env.TEST_DATABASE_URL ??= "postgres://foodie:foodie@localhost:5432/foodie_test";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["src/**/*.test.ts"],
          exclude: ["src/**/*.int.test.ts"],
        },
      },
      {
        // Real Postgres + PostGIS; see test/integration/global-setup.ts.
        extends: true,
        test: {
          name: "integration",
          include: ["src/**/*.int.test.ts"],
          globalSetup: ["test/integration/global-setup.ts"],
          setupFiles: ["test/integration/setup.ts"],
          env: { DATABASE_URL: process.env.TEST_DATABASE_URL },
        },
      },
    ],
  },
});
