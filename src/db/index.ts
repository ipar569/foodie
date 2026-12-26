import type { PgDatabase } from "drizzle-orm/pg-core";
import { drizzle, type PostgresJsQueryResultHKT } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;

/** Lazily-created DB client so pages that don't need the DB still build without one. */
let _db: ReturnType<typeof drizzle<typeof schema>> | undefined;

export function db() {
  if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.");
  _db ??= drizzle(postgres(url, { max: 5 }), { schema });
  return _db;
}

/** The database or a transaction on it, for code that works on either (jobs, seeding, tests). */
export type Db = PgDatabase<PostgresJsQueryResultHKT, typeof schema>;
