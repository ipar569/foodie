/**
 * The integration test database URL (default set in vitest.config.mts), checked to be a
 * throwaway `*_test` database: global setup drops and recreates it on every run.
 */
export function testDatabase(): { url: string; name: string } {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("TEST_DATABASE_URL is not set; run integration tests with `npm run test:int`.");
  const name = new URL(url).pathname.slice(1);
  if (!/^[a-z0-9_]+_test$/.test(name)) {
    throw new Error(`Integration tests only run against a database named *_test, got "${name}".`);
  }
  return { url, name };
}
