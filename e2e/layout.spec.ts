import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Lighthouse's accessibility score is built on axe-core: no WCAG A/AA violations keeps it ≥ 95.
const PAGES = [
  ["home", "/"],
  ["country", "/nz"],
  ["city", "/nz/auckland"],
  ["place", "/place/ramenya-ramenya"],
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

test("an unknown URL gets the not-found page inside the site layout, kept out of search", async ({
  page,
}) => {
  // "/no-such-page" matches the /[country] route, whose notFound() runs at request time: with
  // Cache Components the status is 200 once the shell has streamed, so `noindex` is what keeps
  // it out of search. A proxy check (M1-11, with the 308 redirects) will make it a real 404.
  await page.goto("/no-such-page");
  await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
  await expect(page.getByRole("banner")).toBeVisible();
  await expect(page.getByRole("contentinfo")).toBeVisible();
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
