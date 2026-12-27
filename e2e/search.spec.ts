import { expect, test } from "@playwright/test";

// The search page (M1-06) and the search-first home page (M1-12). Data: test/integration/fixture.ts.

test("type a dish, press Enter, filter by suburb, open a place", async ({ page }) => {
  await page.goto("/");
  const box = page.getByRole("main").getByPlaceholder(/in Auckland/);
  await box.fill("ramen");
  await box.press("Enter");
  await expect(page).toHaveURL("/search?q=ramen&country=nz&city=auckland");
  await expect(
    page.getByRole("heading", { level: 1, name: "Results for “ramen” in Auckland" }),
  ).toBeVisible();

  const main = page.getByRole("main");
  await main.getByLabel("Suburb", { exact: true }).selectOption("mt-eden");
  await expect(page).toHaveURL(/suburb=mt-eden/);
  await expect(main.getByText("No places match.")).toBeVisible();

  await main.getByLabel("Suburb", { exact: true }).selectOption("ponsonby");
  await expect(page).toHaveURL(/suburb=ponsonby/);
  await expect(main.getByRole("link", { name: "Ponsonby (remove filter)" })).toBeVisible();
  await main.getByRole("link", { name: "Ramen Ya" }).click();
  await expect(page).toHaveURL("/place/ramenya-ramenya");
});

test("search results can be shown on a map, and are kept out of search engines", async ({ page }) => {
  await page.goto("/search?q=&country=nz&city=auckland");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  const main = page.getByRole("main");
  await expect(main.getByText("4 places")).toBeVisible();

  await main.getByRole("button", { name: "Map" }).click();
  await expect(main.getByRole("button", { name: "Map" })).toHaveAttribute("aria-pressed", "true");
  await expect(main.getByTestId("map")).toBeVisible();
  await expect(main.getByRole("link", { name: "Ramen Ya" })).toBeHidden();
});

test("the open now filter and removing a filter", async ({ page }) => {
  await page.goto("/search?q=&country=nz&city=auckland");
  const main = page.getByRole("main");
  await main.getByLabel("Open now", { exact: true }).check();
  await expect(page).toHaveURL(/open=1/);
  await expect(main.getByRole("link", { name: "Open now (remove filter)" })).toBeVisible();

  await main.getByRole("link", { name: "Open now (remove filter)" }).click();
  await expect(page).not.toHaveURL(/open=1/);
  await expect(main.getByText("4 places")).toBeVisible();
});

test("an unknown city on the search page is not found", async ({ page }) => {
  await page.goto("/search?q=ramen&country=nz&city=atlantis");
  await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
});

test("home: pick a city, and its search box, chips and widgets follow", async ({ page }) => {
  await page.goto("/");
  const main = page.getByRole("main");
  await expect(
    main.getByRole("navigation", { name: "Popular in Auckland" }).getByRole("link", { name: "Ramen" }),
  ).toHaveAttribute("href", "/nz/auckland/dish/ramen");
  await expect(main.getByRole("heading", { name: "Top places in Auckland" })).toBeVisible();

  await main.getByLabel("City", { exact: true }).selectOption("nz/wellington");
  await expect(page).toHaveURL("/?country=nz&city=wellington");
  await expect(main.getByPlaceholder(/in Wellington/)).toBeVisible();
  const top = main.locator("section", {
    has: page.getByRole("heading", { name: "Top places in Wellington" }),
  });
  await expect(top.getByRole("link", { name: "Wellington Ramen" })).toBeVisible();
});
