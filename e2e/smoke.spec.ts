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
  await expect(page.getByRole("link", { name: "View on Google Maps" })).toHaveAttribute(
    "href",
    "https://www.google.com/maps/search/?api=1&query=Ramen+Ya%2C+1+Ponsonby+Rd%2C+Ponsonby%2C+Auckland%2C+New+Zealand",
  );
});

test("the public site shows no ad placeholders", async ({ page }) => {
  await page.goto("/nz/auckland");
  await expect(page.getByRole("heading", { name: "How we rate" })).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Advertisement" })).toHaveCount(0);
  await expect(page.getByText("Ad placeholder")).toHaveCount(0);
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
