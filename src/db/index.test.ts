import { afterEach, describe, expect, it, vi } from "vitest";

const getCloudflareContext = vi.fn();
vi.mock("@opennextjs/cloudflare", () => ({ getCloudflareContext: () => getCloudflareContext() }));

const { hasDatabase } = await import("./index");

describe("hasDatabase", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    getCloudflareContext.mockReset();
  });

  it("under Node, follows DATABASE_URL", () => {
    vi.stubEnv("DATABASE_URL", "postgres://localhost/foodie");
    expect(hasDatabase()).toBe(true);
    vi.stubEnv("DATABASE_URL", "");
    expect(hasDatabase()).toBe(false);
  });

  describe("on Workers", () => {
    const onWorkers = () => vi.stubGlobal("navigator", { userAgent: "Cloudflare-Workers" });

    it("is true with the Hyperdrive binding, even without DATABASE_URL", () => {
      onWorkers();
      vi.stubEnv("DATABASE_URL", "");
      getCloudflareContext.mockReturnValue({
        env: { HYPERDRIVE: { connectionString: "postgres://hyperdrive" } },
      });
      expect(hasDatabase()).toBe(true);
    });

    it("is false without the binding, or outside a request", () => {
      onWorkers();
      getCloudflareContext.mockReturnValue({ env: {} });
      expect(hasDatabase()).toBe(false);
      getCloudflareContext.mockImplementation(() => {
        throw new Error("not in a request");
      });
      expect(hasDatabase()).toBe(false);
    });
  });
});
