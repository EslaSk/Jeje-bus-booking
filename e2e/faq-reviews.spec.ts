import { expect, test } from "@playwright/test";
import { skipIntro } from "./helpers";

test.beforeEach(async ({ page }) => {
  await skipIntro(page);
});

test("the FAQ is searchable and each answer has its own link", async ({ page }) => {
  await page.goto("/help");
  const main = page.locator("main:visible");
  await expect(main.getByTestId("faq-refunds")).toBeVisible();
  await main.getByTestId("all-faq").click();
  await page.waitForURL(/\/faq$/);

  await expect(main.getByRole("heading", { level: 1 })).toHaveText("Frequently asked questions");
  await expect(main.getByRole("heading", { name: "Jeje Express parcels" })).toBeVisible();

  const search = main.getByLabel("Search questions");
  await search.fill("refund cancel");
  await expect(main.locator("#faq-count")).toContainText("found");
  const refunds = main.getByTestId("faq-refunds");
  await expect(refunds).toHaveAttribute("open", "");
  await expect(refunds).toContainText("100% back 24 hours or more before departure");
  await expect(main.getByTestId("faq-parcel-sizes")).toHaveCount(0);

  await search.fill("zzqxj");
  await expect(main.getByText(/No questions match/)).toBeVisible();

  // A shared link opens that answer.
  await page.goto("/faq#concierge");
  await expect(main.getByTestId("faq-concierge")).toHaveAttribute("open", "");
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);
});

test("the reviews page shows the score and filters by route and vehicle", async ({ page }) => {
  await page.goto("/reviews");
  const main = page.locator("main:visible");
  await expect(main.getByRole("heading", { level: 1 })).toHaveText("Passenger reviews");
  await expect(main.getByTestId("review-summary")).toBeVisible();

  const filters = main.getByTestId("review-filters");
  await filters.getByLabel("Route").selectOption({ index: 1 });
  await filters.getByLabel("Vehicle").selectOption("minibus");
  await filters.getByRole("button", { name: "Show reviews" }).click();
  await page.waitForURL(/\/reviews\?route=.*type=minibus/);
  await expect(main.getByTestId("review-summary")).toContainText("→");
  await expect(filters.getByRole("link", { name: "Clear" })).toBeVisible();

  // Made-up filters fall back to everything rather than erroring.
  await page.goto("/reviews?route=Mars%7CVenus&type=rocket&page=999");
  await expect(main.getByTestId("review-summary")).toContainText("All Jeje trips");
});

test("the About page tells the Jeje story with every service and real figures", async ({ page }) => {
  await page.goto("/about");
  const main = page.locator("main:visible");
  await expect(main.getByRole("heading", { level: 1 })).toContainText("Travel between cities");
  await expect(main.getByTestId("about-services").getByRole("listitem")).toHaveCount(6);
  await expect(main.getByRole("img", { name: /Toyota HiAce minibus/ })).toBeVisible();
  await expect(main.getByTestId("about-numbers")).toContainText("cities connected");
  await expect(main.getByLabel("Seating plan: 9 seats")).toBeVisible();
  await main.getByRole("link", { name: "See Prestige" }).click();
  await page.waitForURL(/\/prestige$/);
});
