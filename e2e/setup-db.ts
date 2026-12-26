/**
 * `npm run test:e2e` runs this first: recreates the E2E database (foodie_e2e, never the dev
 * database) with the integration fixture, before Playwright builds and starts the app on it.
 */
import { seedFixture } from "../test/integration/fixture";
import { resetDatabase } from "../test/reset-db";
import { E2E_DATABASE_URL } from "./env";

resetDatabase(E2E_DATABASE_URL, seedFixture).then(
  () => console.log(`E2E database ready: ${new URL(E2E_DATABASE_URL).pathname.slice(1)}`),
  (e: unknown) => {
    console.error(e);
    process.exit(1);
  },
);
