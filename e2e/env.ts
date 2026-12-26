/**
 * E2E settings, shared by the database script and playwright.config.ts. The default URL is the
 * docker compose Postgres (throwaway test credentials, the same as CI's service container).
 */
export const E2E_DATABASE_URL =
  process.env.E2E_DATABASE_URL ?? "postgres://foodie:foodie@localhost:5432/foodie_e2e";

/** Not 3000 or 3100, so a dev or preview server already running is never mistaken for the E2E app. */
export const E2E_PORT = 3200;
