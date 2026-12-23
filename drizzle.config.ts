// Config for drizzle-kit (run via `npm run db:generate` / `db:migrate`, which use npx).
const config = {
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
  extensionsFilters: ["postgis"],
};
export default config;
