import { expect, test } from "@playwright/test";
import { skipIntro } from "./helpers";

test.beforeEach(async ({ page }) => {
  await skipIntro(page);
});

test("a visitor switches to Hausa and the site keeps it", async ({ page }) => {
  await page.goto("/");
  const main = page.locator("main:visible");
  await expect(main.getByRole("heading", { level: 1 })).toContainText("Pick your seat.");

  await page.getByTestId("language-switcher").getByLabel("Language").selectOption("ha");
  await expect(main.getByRole("heading", { level: 1 })).toContainText("Zaɓi kujerarka.");
  await expect(page.getByRole("button", { name: "Nemo tafiya" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "ha");
  await expect(page.getByTestId("language-switcher")).toContainText("Wasu shafuka har yanzu da Turanci kawai suke.");

  // The choice is remembered on other pages.
  await page.goto("/charter");
  await expect(main.getByRole("heading", { level: 1 })).toHaveText("Yi hayar motar gaba ɗaya");

  await page.getByTestId("language-switcher").getByLabel("Harshe").selectOption("en");
  await expect(main.getByRole("heading", { level: 1 })).toHaveText("Hire the whole vehicle");
});

test("the browser's language is used until the visitor chooses", async ({ browser }) => {
  const ctx = await browser.newContext({ locale: "yo-NG" });
  const page = await ctx.newPage();
  await skipIntro(page);
  await page.goto("/");
  await expect(page.locator("main:visible").getByRole("heading", { level: 1 })).toContainText("Yan ìjókòó rẹ.");
  await ctx.close();
});
