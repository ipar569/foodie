/**
 * Runs once before the integration project: recreates the test database, applies
 * every migration in drizzle/, loads the fixture and a synthetic Auckland-sized city
 * for performance tests (test/integration/bulk.ts). Needs Postgres + PostGIS:
 * `docker compose up -d` locally, a service container in CI.
 */
import { fileURLToPath } from "node:url";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import * as schema from "@/db/schema";
import { testDatabase } from "./db-url";
import { seedBulkCity } from "./bulk";
import { seedFixture } from "./fixture";

const migrationsFolder = fileURLToPath(new URL("../../drizzle", import.meta.url));

export default async function setup() {
  const { url, name } = testDatabase();

  const adminUrl = new URL(url);
  adminUrl.pathname = "/postgres";
  const admin = postgres(adminUrl.href, { max: 1, onnotice: () => {} });
  try {
    await admin.unsafe(`drop database if exists "${name}" with (force)`);
    await admin.unsafe(`create database "${name}"`);
  } catch (e) {
    throw new Error(
      `Could not reach the test database at ${adminUrl.host}. Is Postgres running (docker compose up -d)?`,
      { cause: e },
    );
  } finally {
    await admin.end();
  }

  const client = postgres(url, { max: 1, onnotice: () => {} });
  try {
    const db = drizzle(client, { schema });
    await migrate(db, { migrationsFolder });
    await seedFixture(db);
    await seedBulkCity(db);
  } finally {
    await client.end();
  }
}
