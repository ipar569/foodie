/**
 * Recreates a throwaway database, applies every migration in drizzle/ and loads seed data.
 * Shared by the integration tests (foodie_test) and the E2E tests (foodie_e2e). Needs
 * Postgres + PostGIS: `docker compose up -d` locally, a service container in CI.
 */
import { fileURLToPath } from "node:url";
import { Client } from "pg";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import * as schema from "@/db/schema";

const migrationsFolder = fileURLToPath(new URL("../drizzle", import.meta.url));

/** The database name in `url`, checked to be a throwaway one: it is dropped on every run. */
export function throwawayName(url: string): string {
  const name = new URL(url).pathname.slice(1);
  if (!/^[a-z0-9_]+_(test|e2e)$/.test(name)) {
    throw new Error(`Tests only run against a database named *_test or *_e2e, got "${name}".`);
  }
  return name;
}

export async function resetDatabase(
  url: string,
  seed: (db: NodePgDatabase<typeof schema>) => Promise<void>,
): Promise<void> {
  const name = throwawayName(url);

  const adminUrl = new URL(url);
  adminUrl.pathname = "/postgres";
  const admin = new Client({ connectionString: adminUrl.href });
  try {
    await admin.connect();
    await admin.query(`drop database if exists "${name}" with (force)`);
    await admin.query(`create database "${name}"`);
  } catch (e) {
    throw new Error(
      `Could not reach the test database at ${adminUrl.host}. Is Postgres running (docker compose up -d)?`,
      { cause: e },
    );
  } finally {
    await admin.end();
  }

  const client = new Client({ connectionString: url });
  try {
    await client.connect();
    const db = drizzle(client, { schema });
    await migrate(db, { migrationsFolder });
    await seed(db);
  } finally {
    await client.end();
  }
}
