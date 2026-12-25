import { expect, test } from "@playwright/test";
import { fillCard, holdAndGoToPayment, openFirstTrip, pickSeats, skipIntro, TEST_CARD_SUCCESS } from "./helpers";
import { E2E_PASSENGER, e2ePromoCode } from "./passenger";

test.beforeEach(async ({ page }) => {
  await skipIntro(page);
});

const naira = (text: string) => Number(text.replace(/[^0-9]/g, ""));

test("a promo code takes 10% off, and the paid booking keeps the breakdown", async ({ page }, testInfo) => {
  const promoCode = e2ePromoCode(testInfo.project.name);
  await openFirstTrip(page, "Abuja", "Kano");
  await pickSeats(page, 2);
  const reference = await holdAndGoToPayment(page);
  const main = page.locator("main:visible");

  const before = naira(await main.getByTestId("booking-total").textContent() ?? "");
  await expect(main.getByTestId("loyalty-note")).toContainText("5 more trips");

  await main.getByLabel("Have a promo code?").fill("not-a-code");
  await main.getByRole("button", { name: "Apply" }).click();
  await expect(main.getByRole("alert").filter({ hasText: "isn't valid" })).toBeVisible();

  await main.getByLabel("Have a promo code?").fill(promoCode.toLowerCase());
  await main.getByRole("button", { name: "Apply" }).click();
  await expect(main.getByTestId("promo-applied")).toHaveText(promoCode);
  const discount = naira(await main.getByTestId("discount").textContent() ?? "");
  expect(discount).toBe(Math.floor(before / 10));
  await expect(main.getByTestId("booking-total")).toHaveText(new RegExp((before - discount).toLocaleString("en-NG")));
  await expect(main.getByRole("button", { name: /^Pay ₦/ })).toContainText((before - discount).toLocaleString("en-NG"));

  await fillCard(page, TEST_CARD_SUCCESS);
  await main.getByRole("button", { name: /^Pay ₦/ }).click();
  await page.waitForURL(new RegExp(`/bookings/${reference}$`));
  const done = page.locator("main:visible");
  await expect(done.getByTestId("discount")).toBeVisible();
  expect(naira(await done.getByTestId("booking-total").textContent() ?? "")).toBe(before - discount);
});

test("the account page shows the loyalty level and a referral code", async ({ page }) => {
  await page.goto("/account");
  await page.waitForURL(/\/sign-in\?next=/);
  await page.getByLabel("Email").fill(E2E_PASSENGER.email);
  await page.getByLabel("Password").fill(E2E_PASSENGER.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(/\/account$/);
  const main = page.locator("main:visible");
  await expect(main.getByTestId("loyalty-level")).toHaveText("Starter");
  await expect(main.getByRole("progressbar", { name: /Progress to Silver/ })).toBeVisible();
  await expect(main.getByTestId("referral-code")).toHaveText(/^[A-HJ-NP-Z2-9]{6}$/);
  await expect(main.getByTestId("upgrades-left")).toHaveText("0");
});

test("a referral link fills in the friend's code on sign-up", async ({ page }) => {
  await page.goto("/register?ref=k7mp2q");
  await expect(page.getByTestId("referral-banner")).toContainText("K7MP2Q");
});
