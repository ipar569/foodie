import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { PgDatabase } from "drizzle-orm/pg-core";
import { drizzle, type NodePgDatabase, type NodePgQueryResultHKT } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

type Database = NodePgDatabase<typeof schema> & { $client: Pool };

/** The Hyperdrive binding as the Worker sees it (see wrangler.jsonc). */
type HyperdriveEnv = { HYPERDRIVE?: { connectionString: string } };

/** True inside a Cloudflare Worker (the hosted site), false under Node (dev, tests, scripts). */
function onWorkers(): boolean {
  return typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";
}

/** The Worker's Hyperdrive binding, or undefined outside a request or when it's missing. */
function hyperdriveUrl(): string | undefined {
  try {
    return (getCloudflareContext().env as HyperdriveEnv).HYPERDRIVE?.connectionString;
  } catch {
    return undefined;
  }
}

/**
 * Whether a database is configured: the Hyperdrive binding on Workers, DATABASE_URL under Node.
 * Pages and route handlers check this before querying, so the app still builds and renders
 * without a database. The hosted Worker has no DATABASE_URL, only the binding.
 */
export function hasDatabase(): boolean {
  return onWorkers() ? Boolean(hyperdriveUrl()) : Boolean(process.env.DATABASE_URL);
}

/** Lazily-created Node client so pages that don't need the DB still build without one. */
let _db: Database | undefined;

/**
 * On Workers a client can't be shared between requests (no I/O across request contexts), so each
 * request gets its own, keyed by its ExecutionContext. Hyperdrive pools the connections to Neon,
 * so a new client per request is cheap. Cloudflare recommends node-postgres for Drizzle over
 * Hyperdrive; Postgres.js through Drizzle is not supported there.
 */
const perRequest = new WeakMap<object, Database>();

export function db(): Database {
  if (onWorkers()) {
    const { env, ctx } = getCloudflareContext();
    let d = perRequest.get(ctx);
    if (!d) {
      const url = (env as HyperdriveEnv).HYPERDRIVE?.connectionString;
      if (!url) throw new Error("The HYPERDRIVE binding is missing. Check wrangler.jsonc.");
      // Workers allow 6 concurrent outbound connections per request.
      d = drizzle(new Pool({ connectionString: url, max: 5 }), { schema });
      perRequest.set(ctx, d);
    }
    return d;
  }

  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.");
  _db ??= drizzle(new Pool({ connectionString: url, max: 5 }), { schema });
  return _db;
}

/** The database or a transaction on it, for code that works on either (jobs, seeding, tests). */
export type Db = PgDatabase<NodePgQueryResultHKT, typeof schema>;
