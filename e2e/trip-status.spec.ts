import { expect, test } from "@playwright/test";
import { fillCard, holdAndGoToPayment, openFirstTrip, pickSeats, skipIntro, TEST_CARD_SUCCESS } from "./helpers";

test.beforeEach(async ({ page }) => {
  await skipIntro(page);
});

test("a paid booking shows the trip status, arrival estimate, driver and vehicle, and help options", async ({ page }) => {
  await openFirstTrip(page, "Lagos", "Ibadan");
  await pickSeats(page, 1);
  const reference = await holdAndGoToPayment(page);
  await fillCard(page, TEST_CARD_SUCCESS);
  await page.getByRole("button", { name: /^Pay ₦/ }).click();
  await page.waitForURL(new RegExp(`/bookings/${reference}$`));

  const main = page.locator("main:visible");
  const status = main.getByTestId("trip-status");
  await expect(status).toBeVisible();
  await expect(main.getByTestId("trip-status-label")).toHaveText(/On time|Delayed|Boarding now|Departed|Arrived/);
  await expect(status).toContainText("Arrives about");
  await expect(main.getByTestId("driver-card")).toContainText(/Check the plate before you board/);
  await expect(main.getByRole("link", { name: "Message us" })).toHaveAttribute("href", `/account/messages/new?topic=booking&booking=${reference}`);
  await expect(main.getByTestId("whatsapp-link")).toHaveAttribute("href", new RegExp(`text=.*${reference}`));
});

test("signed-out visitors are asked to sign in before joining a waitlist", async ({ page }) => {
  await openFirstTrip(page, "Lagos", "Ibadan");
  const tripUrl = page.url().split("?")[0];
  await page.goto(`${tripUrl}/waitlist`);
  const main = page.locator("main:visible");
  await expect(main.getByRole("heading", { name: /waitlist/ })).toBeVisible();
  await expect(main.getByRole("link", { name: "Sign in to join the waitlist" })).toBeVisible();
});
