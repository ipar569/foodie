// Config for drizzle-kit (run via `npm run db:generate` / `db:migrate`, which use npx).
import { existsSync } from "node:fs";

if (!process.env.DATABASE_URL && existsSync(".env.local")) process.loadEnvFile(".env.local");

const config = {
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
  extensionsFilters: ["postgis"],
};
export default config;
