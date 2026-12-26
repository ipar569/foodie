import { defineConfig, devices } from "@playwright/test";
import { E2E_DATABASE_URL, E2E_PORT } from "./e2e/env";

const baseURL = `http://localhost:${E2E_PORT}`;
const ci = !!process.env.CI;

/**
 * E2E tests: a production build of the app on the E2E database (see e2e/setup-db.ts), driven
 * in Chromium at desktop and phone sizes. Run with `npm run test:e2e`.
 */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  reporter: ci ? [["github"], ["html", { open: "never" }]] : [["list"]],
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: `npm run build && npx next start -p ${E2E_PORT}`,
    url: baseURL,
    // Always our own server, built against the E2E database.
    reuseExistingServer: false,
    timeout: 300_000,
    // Process env beats .env.local, so the app never reads the dev database here.
    env: { DATABASE_URL: E2E_DATABASE_URL, NEXT_PUBLIC_SITE_URL: baseURL },
  },
});
