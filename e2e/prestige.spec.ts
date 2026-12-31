import { expect, test } from "@playwright/test";
import { lagosDate, skipIntro } from "./helpers";
import { E2E_PASSENGER } from "./passenger";

test.beforeEach(async ({ page }) => {
  await skipIntro(page);
});

test("the Prestige page shows the 6-seat V-Class, prices and lounges", async ({ page }) => {
  await page.goto("/prestige");
  const main = page.locator("main:visible");
  await expect(main.getByRole("heading", { level: 1 })).toContainText("The whole V-Class");
  await expect(main.getByLabel("Seating plan: 6 seats")).toBeVisible();
  await expect(main.getByTestId("prestige-prices")).toContainText("Abuja → Lagos");
  await expect(main.getByTestId("lounges").getByRole("listitem")).toHaveCount(6);
  await main.getByRole("link", { name: "See membership" }).click();
  await page.waitForURL(/\/prestige\/concierge$/);
  await expect(main.getByRole("heading", { level: 1 })).toHaveText("Jeje Concierge");
});

test("the Prestige page links to the 360° V-Class viewer", async ({ page }) => {
  await page.goto("/prestige");
  const main = page.locator("main:visible");
  await main.getByRole("link", { name: /V-Class in 360°/ }).click();
  await page.waitForURL(/\/prestige\/360$/);
  await expect(main.getByRole("heading", { level: 1 })).toHaveText("The V-Class, inside and out.");
  const viewer = main.getByTestId("prestige-360");
  await expect(viewer).toHaveAttribute("src", /sketchfab\.com\/models\/034cce30564d4f6fb5569bb4faa91832\/embed/);
  await expect(viewer).toHaveAttribute("title", /3D model of a black Mercedes-Benz V-Class/);
});

test("a passenger prices a Prestige hire with door-to-door and sees the drop-off field", async ({ page }) => {
  const day = test.info().project.name === "phone" ? 19 : 17;
  await page.goto("/charter");
  const main = page.locator("main:visible");
  await main.getByLabel("From", { exact: true }).selectOption("Abuja");
  await main.getByLabel("To", { exact: true }).selectOption("Lagos");
  await main.getByLabel("Pickup date").fill(lagosDate(day));
  await main.getByLabel("Pickup time", { exact: true }).fill("07:00");
  await main.getByLabel("People").fill("6");
  await main.getByRole("button", { name: "See prices" }).click();
  await page.waitForURL(/\/charter\?/);

  const prestige = main.getByTestId("charter-option-prestige");
  await expect(prestige).toContainText("Prestige V-Class");
  await expect(prestige).toContainText("meet & greet");
  await prestige.getByRole("link", { name: /^With door-to-door/ }).click();

  await page.waitForURL(/\/sign-in\?next=/);
  await page.getByLabel("Email").fill(E2E_PASSENGER.email);
  await page.getByLabel("Password").fill(E2E_PASSENGER.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(/\/charter\/book\?.*d2d=1/);

  await expect(main.getByLabel("Pickup address")).toBeVisible();
  await expect(main.getByLabel(/^Drop-off address/)).toBeVisible();
  await main.getByTestId("toggle-d2d").click();
  await page.waitForURL((url) => !url.search.includes("d2d=1"));
  await expect(main.getByLabel(/^Drop-off address/)).toHaveCount(0);
});
