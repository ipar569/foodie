import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Lighthouse's accessibility score is built on axe-core: no WCAG A/AA violations keeps it ≥ 95.
const PAGES = [
  ["home", "/"],
  ["country", "/nz"],
  ["city", "/nz/auckland"],
  ["suburb", "/nz/auckland/ponsonby"],
  ["cuisine", "/nz/auckland/cuisine/japanese"],
  ["dish", "/nz/auckland/dish/ramen"],
  ["place", "/place/ramenya-ramenya"],
  ["search", "/search?q=ramen&country=nz&city=auckland"],
  ["new openings", "/nz/auckland/new"],
  ["lists", "/nz/auckland/lists"],
  ["list", "/nz/auckland/lists/auckland-ramen"],
  ["near", "/near"],
  ["404", "/no-such-page"],
] as const;

for (const [name, path] of PAGES) {
  test(`${name} page has no WCAG A/AA violations`, async ({ page }) => {
    await page.goto(path);
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual(
      [],
    );
  });
}

test("an unknown country gets a real 404 with the not-found page inside the site layout", async ({
  page,
}) => {
  // "/no-such-page" would match the /[country] route; src/proxy.ts answers it before rendering.
  const response = await page.goto("/no-such-page");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
  await expect(page.getByRole("banner")).toBeVisible();
  await expect(page.getByRole("contentinfo")).toBeVisible();
});

test("a city that isn't live yet returns a 404 status", async ({ page }) => {
  const response = await page.goto("/nz/hamilton");
  expect(response?.status()).toBe(404);
});

test("an unknown suburb gets the not-found page, kept out of search", async ({ page }) => {
  // Suburbs live in the database, which the proxy doesn't read: the page's own notFound() runs
  // after the shell has streamed, so the status is 200 and `noindex` keeps it out of search.
  await page.goto("/nz/auckland/no-such-suburb");
  await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
  await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
});

test("a URL no route matches returns a 404 status", async ({ page }) => {
  const response = await page.goto("/nz/auckland/no/such/page");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
});

test("the skip link is the first stop and moves focus to the content", async ({ page, isMobile }) => {
  test.skip(isMobile, "Keyboard navigation");
  await page.goto("/nz/auckland");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();
});
