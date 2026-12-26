/**
 * Runs once before the integration project: recreates the test database, applies every
 * migration, loads the fixture and a synthetic Auckland-sized city for performance tests
 * (test/integration/bulk.ts). See test/reset-db.ts.
 */
import { resetDatabase } from "../reset-db";
import { testDatabase } from "./db-url";
import { seedBulkCity } from "./bulk";
import { seedFixture } from "./fixture";

export default async function setup() {
  const { url } = testDatabase();
  await resetDatabase(url, async (db) => {
    await seedFixture(db);
    await seedBulkCity(db);
  });
}
