import { expect, test, type Page } from "@playwright/test";

// Data: test/integration/fixture.ts (loaded by e2e/setup-db.ts).
const widget = (page: Page, name: string | RegExp) =>
  page.getByRole("main").locator("section", { has: page.getByRole("heading", { name }) });

test("best of a dish: a popular dish of the day, with See all on its dish page", async ({ page }) => {
  await page.goto("/");
  // The dish rotates daily between the fixture's two dishes.
  const best = widget(page, /^Best (Ramen|Pizza) in Auckland$/);
  await expect(best).toBeVisible();
  await best.getByRole("link", { name: "See all" }).click();
  await expect(page).toHaveURL(/\/nz\/auckland\/dish\/(ramen|pizza)$/);
  await expect(
    page.getByRole("heading", { level: 1, name: /^Best (Ramen|Pizza) in Auckland$/ }),
  ).toBeVisible();
});

test("top places links to the city page", async ({ page }) => {
  await page.goto("/");
  await expect(widget(page, "Top places in Auckland").getByRole("link", { name: "See all" })).toHaveAttribute(
    "href",
    "/nz/auckland",
  );
});

test.describe("near you, with the location allowed", () => {
  test.use({ geolocation: { latitude: -36.85, longitude: 174.76 }, permissions: ["geolocation"] });

  test("loads straight away, and See all shows the full list", async ({ page }) => {
    await page.goto("/");
    const near = widget(page, "Near you");
    await expect(near.getByRole("link", { name: "Ramen Ya" })).toBeVisible();
    await expect(near.getByText("890 m")).toBeVisible();

    await near.getByRole("link", { name: "See all" }).click();
    await expect(page).toHaveURL("/near");
    await expect(page.getByRole("heading", { level: 1, name: "Places near you" })).toBeVisible();
    const main = page.getByRole("main");
    await expect(main.getByRole("link", { name: "Corner Cafe" })).toBeVisible();
    await expect(main.getByRole("link", { name: "Aardvark Eats" })).toHaveCount(0);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });
});

test("near you asks first when the location isn't allowed yet", async ({ page }) => {
  await page.goto("/");
  const near = widget(page, "Near you");
  await expect(near.getByRole("button", { name: "Show places near me" })).toBeVisible();
  await expect(near.getByRole("link", { name: "Ramen Ya" })).toHaveCount(0);
});

test("new openings has its own page", async ({ page }) => {
  // The fixture has no new places: the page says so and stays out of search results.
  await page.goto("/nz/auckland/new");
  await expect(page.getByRole("heading", { level: 1, name: "New in Auckland" })).toBeVisible();
  await expect(page.getByText("No new openings in Auckland in the last 90 days.")).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("editorial lists have their own pages, and unknown ones are a real 404", async ({ page }) => {
  await page.goto("/nz/auckland/lists");
  await expect(page.getByRole("heading", { level: 1, name: "Lists for Auckland" })).toBeVisible();

  // The bundled lists name real places, which the fixture doesn't have.
  await page.goto("/nz/auckland/lists/auckland-ramen");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Lists" }),
  ).toHaveAttribute("href", "/nz/auckland/lists");

  const res = await page.goto("/nz/auckland/lists/no-such-list");
  expect(res?.status()).toBe(404);
});
