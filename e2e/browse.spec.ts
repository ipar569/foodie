import { expect, test } from "@playwright/test";

// Suburb, cuisine and dish pages (M1-11) and the SEO basics (M1-19). Data: test/integration/fixture.ts.

test("old filter URLs move to their own pages with a 308", async ({ request, page }) => {
  const res = await request.get("/nz/auckland?cuisine=japanese", { maxRedirects: 0 });
  expect(res.status()).toBe(308);
  expect(res.headers()["location"]).toMatch(/\/nz\/auckland\/cuisine\/japanese$/);

  const dish = await request.get("/nz/auckland?dish=ramen&page=2", { maxRedirects: 0 });
  expect(dish.status()).toBe(308);
  expect(dish.headers()["location"]).toMatch(/\/nz\/auckland\/dish\/ramen\?page=2$/);

  await page.goto("/nz/auckland?dish=ramen");
  await expect(page).toHaveURL("/nz/auckland/dish/ramen");
});

test("a city's later pages render from their own route, under the public URL", async ({ page, request }) => {
  // The proxy rewrites ?page=2 to /nz/auckland/page/2 so the first page can be prerendered whole.
  await page.goto("/nz/auckland?page=2");
  await expect(page).toHaveURL("/nz/auckland?page=2");
  await expect(page).toHaveTitle("Best food in Auckland: top places & dishes (page 2) | Foodie");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Best food in Auckland");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/nz\/auckland\?page=2$/);

  // Page 3 on render from a route whose shell is prerendered per city (/nz/auckland/page/later).
  // The fixture has too few places to fill page 3; this checks the route, title and canonical.
  await page.goto("/nz/auckland?page=3");
  await expect(page).toHaveURL("/nz/auckland?page=3");
  await expect(page).toHaveTitle("Best food in Auckland: top places & dishes (page 3) | Foodie");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Best food in Auckland");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/nz\/auckland\?page=3$/);

  expect((await request.get("/nz/auckland/page/1")).status()).toBe(404);
  expect((await request.get("/nz/auckland/page/3")).status()).toBe(404);
  expect((await request.get("/home/nz/hamilton")).status()).toBe(404);
});

const PAGES = [
  {
    path: "/nz/auckland/ponsonby",
    h1: "Best food in Ponsonby, Auckland",
    title: "Best food in Ponsonby, Auckland: top places to eat | Foodie",
    crumb: "Ponsonby",
  },
  {
    path: "/nz/auckland/cuisine/japanese",
    h1: "Best Japanese food in Auckland",
    title: "Best Japanese food in Auckland: top places, ranked | Foodie",
    crumb: "Japanese",
  },
  {
    path: "/nz/auckland/dish/ramen",
    h1: "Best Ramen in Auckland",
    title: "Best Ramen in Auckland: where to eat it | Foodie",
    crumb: "Ramen",
  },
];

for (const p of PAGES) {
  test(`${p.path} lists its places with its own title, description, canonical and breadcrumbs`, async ({
    page,
  }) => {
    await page.goto(p.path);
    await expect(page.getByRole("heading", { level: 1, name: p.h1 })).toBeVisible();
    await expect(page.getByRole("main").getByRole("link", { name: "Ramen Ya" })).toBeVisible();
    await expect(page.getByRole("main").getByRole("link", { name: "Pizza Place" })).toHaveCount(0);
    await expect(page).toHaveTitle(p.title);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /1 place, ranked/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`${p.path}$`));
    await expect(page.locator('meta[property="og:image"]').first()).toHaveAttribute(
      "content",
      /opengraph-image/,
    );

    const crumbs = page.getByRole("navigation", { name: "Breadcrumb" });
    await expect(crumbs.getByRole("link", { name: "Auckland" })).toHaveAttribute("href", "/nz/auckland");
    await expect(crumbs.getByText(p.crumb)).toHaveAttribute("aria-current", "page");
    const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
    const trail = ld.map((t) => JSON.parse(t)).find((d) => d["@type"] === "BreadcrumbList");
    expect(trail.itemListElement.map((i: { name: string }) => i.name)).toEqual([
      "Foodie",
      "Foodie NZ",
      "Auckland",
      p.crumb,
    ]);
  });
}

test("facet chips on the city page lead to the new pages", async ({ page }) => {
  await page.goto("/nz/auckland");
  const main = page.getByRole("main");
  await main.getByRole("link", { name: /^Japanese/ }).click();
  await expect(page).toHaveURL("/nz/auckland/cuisine/japanese");
  await page
    .getByRole("main")
    .getByRole("link", { name: /^Mt Eden/ })
    .click();
  await expect(page).toHaveURL("/nz/auckland/mt-eden");
  await expect(page.getByRole("main").getByRole("link", { name: "Pizza Place" })).toBeVisible();
});

test("a suburb with no places is kept out of search", async ({ page }) => {
  await page.goto("/nz/auckland/mangere");
  await expect(page.getByRole("heading", { level: 1, name: "Best food in Māngere, Auckland" })).toBeVisible();
  await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(1);
});

test("robots.txt keeps crawlers out of search and points to the sitemap", async ({ request }) => {
  const body = await (await request.get("/robots.txt")).text();
  expect(body).toContain("Disallow: /search");
  expect(body).toMatch(/Sitemap: http.*\/sitemap\.xml/);
});

test("the sitemap lists every place, suburb, cuisine and dish page, and not search", async ({ request }) => {
  const index = await request.get("/sitemap.xml");
  expect(index.headers()["content-type"]).toContain("application/xml");
  const files = [...(await index.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  expect(files).toEqual(["/sitemaps/pages.xml", "/sitemaps/places-1.xml"]);

  const urls: string[] = [];
  for (const f of files) {
    const res = await request.get(f);
    expect(res.status()).toBe(200);
    urls.push(...[...(await res.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname));
  }
  expect(urls).toEqual(
    expect.arrayContaining([
      "/",
      "/nz",
      "/nz/auckland",
      "/nz/auckland/ponsonby",
      "/nz/auckland/mt-eden",
      "/nz/auckland/cuisine/japanese",
      "/nz/auckland/cuisine/italian",
      "/nz/auckland/dish/ramen",
      "/nz/auckland/dish/pizza",
      "/place/ramenya-ramenya",
      "/place/cornercf-cornercf",
    ]),
  );
  expect(urls).not.toContain("/nz/auckland/mangere");
  expect(urls).not.toContain("/place/closedsu-closedsu");
  expect(urls.some((u) => u.startsWith("/search"))).toBe(false);
  expect((await request.get("/sitemaps/places-2.xml")).status()).toBe(404);
});

test("pages have link-preview images", async ({ request, page }) => {
  for (const path of ["/opengraph-image", "/place/ramenya-ramenya/opengraph-image"]) {
    const res = await request.get(path);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toBe("image/png");
  }
  await page.goto("/place/ramenya-ramenya");
  await expect(page.locator('meta[property="og:image"]').first()).toHaveAttribute(
    "content",
    /\/place\/ramenya-ramenya\/opengraph-image/,
  );
});
