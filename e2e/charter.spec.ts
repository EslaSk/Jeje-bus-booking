import { expect, test } from "@playwright/test";
import { fillCard, lagosDate, skipIntro, TEST_CARD_SUCCESS } from "./helpers";
import { E2E_PASSENGER } from "./passenger";

test.beforeEach(async ({ page }) => {
  await skipIntro(page);
});

test("a passenger compares vehicles, hires a minibus for a return trip, and pays", async ({ page }) => {
  // Desktop and phone runs hire on different days, so they never compete for the same vehicles.
  const day = test.info().project.name === "phone" ? 12 : 5;
  await page.goto("/charter");
  const main = page.locator("main:visible");
  await main.getByLabel("From", { exact: true }).selectOption("Lagos");
  await main.getByLabel("To", { exact: true }).selectOption("Ibadan");
  await main.getByLabel("Pickup date").fill(lagosDate(day));
  await main.getByLabel("Pickup time", { exact: true }).fill("08:00");
  await main.getByLabel("People").fill("12");
  await main.getByTestId("charter-quote-form").getByText("Return", { exact: true }).click();
  await main.getByLabel("Return date (return trips)").fill(lagosDate(day + 2));
  await main.getByLabel("Return pickup time").fill("16:00");
  await main.getByRole("button", { name: "See prices" }).click();
  await page.waitForURL(/\/charter\?.*trip=return/);

  // The Sienna is too small for 12; the minibus shows outward, return and 2 nights.
  await expect(main.getByTestId("charter-option-comfort")).toContainText("Too small for 12 people");
  const minibus = main.getByTestId("charter-option-minibus");
  await expect(minibus).toContainText("Return (10% off)");
  await expect(minibus).toContainText("2 nights");
  const total = (await minibus.getByTestId("charter-total").textContent())!.trim();
  await minibus.getByRole("link", { name: /^Hire this/ }).click();

  await page.waitForURL(/\/sign-in\?next=/);
  await page.getByLabel("Email").fill(E2E_PASSENGER.email);
  await page.getByLabel("Password").fill(E2E_PASSENGER.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(/\/charter\/book\?/);

  await main.getByLabel("Pickup point").fill("St. Agnes Church, Maryland, Lagos");
  await main.getByLabel("Notes for the driver (optional)").fill("Wedding party, some luggage.");
  await main.getByRole("button", { name: /^Continue to payment/ }).click();
  await expect(main.getByText("Please accept the charter terms.")).toBeVisible();
  await main.getByLabel("I accept the charter terms").check();
  await main.getByRole("button", { name: /^Continue to payment/ }).click();

  await page.waitForURL(/\/charter\/CH-[A-Z0-9]{6}\/pay$/);
  const code = (await main.getByTestId("charter-code").textContent())!.trim();
  await expect(main.getByRole("button", { name: /^Pay ₦/ })).toContainText(total);
  await fillCard(page, TEST_CARD_SUCCESS);
  await main.getByRole("button", { name: /^Pay ₦/ }).click();
  await expect(main.getByTestId("payment-success")).toContainText(code);

  await page.waitForURL(new RegExp(`/charter/${code}$`));
  await expect(main.getByTestId("charter-status")).toHaveText("Booked: assigning your vehicle");
  await expect(main.getByText("St. Agnes Church, Maryland, Lagos")).toBeVisible();

  await page.goto("/account");
  await expect(main.getByTestId("account-charters")).toContainText(code);
});
