import { describe, expect, it } from "vitest";
import { POST } from "./route";

// Data: test/integration/fixture.ts
const post = (body: string) =>
  POST(
    new Request("http://localhost/api/nearby", {
      method: "POST",
      body,
      headers: { "Content-Type": "application/json" },
    }),
  );

describe("POST /api/nearby", () => {
  it("returns places near the position, never stored", async () => {
    const res = await post(JSON.stringify({ lat: -36.8501, lon: 174.7602, limit: 2 }));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    const { places } = await res.json();
    expect(places.map((p: { shortId: string }) => p.shortId)).toEqual(["ramenya", "pizzapl"]);
  });

  it("refuses a bad body", async () => {
    for (const body of ["not json", "{}", JSON.stringify({ lat: 100, lon: 0 })]) {
      const res = await post(body);
      expect(res.status).toBe(400);
      expect(res.headers.get("cache-control")).toBe("private, no-store");
    }
  });
});
