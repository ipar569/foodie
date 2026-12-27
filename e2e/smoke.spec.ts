import { expect, test } from "@playwright/test";

// The journey every visitor takes: home → country → city → place. Data: test/integration/fixture.ts.
test("home → city → place", async ({ page }) => {
  await page.goto("/");
  const main = page.getByRole("main");

  await main.getByRole("link", { name: /Foodie NZ/ }).click();
  await expect(page).toHaveURL("/nz");

  await main.getByRole("link", { name: "Auckland" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Best food in Auckland" })).toBeVisible();

  await main.getByRole("link", { name: "Ramen Ya" }).click();
  await expect(page).toHaveURL("/place/ramenya-ramenya");
  await expect(page.getByRole("heading", { level: 1, name: "Ramen Ya" })).toBeVisible();
  await expect(page.getByText("1 Ponsonby Rd")).toBeVisible();
});

test("every page has the header search box and the footer attribution", async ({ page }) => {
  await page.goto("/nz/auckland");
  await expect(page.getByRole("banner").getByRole("combobox")).toBeVisible();
  await expect(
    page.getByRole("contentinfo").getByRole("link", { name: "OpenStreetMap contributors" }),
  ).toBeVisible();
  await expect(
    page.getByRole("contentinfo").getByRole("link", { name: "Foursquare OS Places" }),
  ).toBeVisible();
});
