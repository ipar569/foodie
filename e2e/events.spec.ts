import { expect, test, type Page } from "@playwright/test";
import { Client } from "pg";
import { E2E_DATABASE_URL } from "./env";

// Data: test/integration/fixture.ts (loaded by e2e/setup-db.ts).

/** What a browser does when the visitor switches to another tab or app. */
const leave = (page: Page) =>
  page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });

async function shares(place: string): Promise<number> {
  const client = new Client({ connectionString: E2E_DATABASE_URL });
  await client.connect();
  try {
    const { rows } = await client.query<{ n: number }>(
      `select count(*)::int as n from engagement_event e join place p on p.id = e.place_id
       where p.short_id = $1 and e.type = 'share'`,
      [place],
    );
    return rows[0].n;
  } finally {
    await client.end();
  }
}

test("views and a share are sent together when the visitor leaves, and stored", async ({ page }) => {
  // Browsers differ in having a share sheet, and tests can't press its buttons.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: () => Promise.resolve(), configurable: true });
  });
  const requests: unknown[] = [];
  page.on("request", (r) => {
    if (new URL(r.url()).pathname === "/api/events") requests.push(r.postDataJSON());
  });
  // The other project runs this test too, so the count can go up by more than one.
  const before = await shares("ramenya");

  await page.goto("/place/ramenya-ramenya");
  await page.getByRole("button", { name: "Share" }).click();
  await page.getByRole("main").getByRole("link", { name: "Ramen", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Best Ramen in Auckland" })).toBeVisible();
  expect(requests).toEqual([]);

  await leave(page);
  await expect
    .poll(() => requests)
    .toEqual([
      {
        events: [
          { type: "view", place: "ramenya" },
          { type: "share", place: "ramenya" },
          { type: "view", dish: "ramen", country: "nz", city: "auckland" },
        ],
      },
    ]);
  await expect.poll(() => shares("ramenya")).toBeGreaterThan(before);
});

test("without a share sheet, Share copies the place's link", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (t: string) => void (document.title = t) },
      configurable: true,
    });
  });
  await page.goto("/place/pizzapl-pizzapl");
  await page.getByRole("button", { name: "Share" }).click();
  await expect(page.getByText("Link copied")).toBeVisible();
  await expect(page).toHaveTitle(/\/place\/pizzapl-pizzapl$/);
});
