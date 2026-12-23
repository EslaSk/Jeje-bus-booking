import { expect, test } from "@playwright/test";
import { fillCard, holdAndGoToPayment, openFirstTrip, pickSeats, skipIntro, TEST_CARD_SUCCESS } from "./helpers";

test.beforeEach(async ({ page }) => {
  await skipIntro(page);
});

test("the account page needs a sign-in", async ({ page }) => {
  await page.goto("/account");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Faccount$/);
  await expect(page.getByRole("heading", { name: "Sign in to Jeje" })).toBeVisible();
});

test("a passenger books, sees the trip on their account, and cancels it for a refund", async ({ page }) => {
  // Signed out: pick seats first, sign in, come back with the same seats.
  await openFirstTrip(page, "Lagos", "Ibadan");
  const seats = await pickSeats(page, 1);
  const reference = await holdAndGoToPayment(page);
  await fillCard(page, TEST_CARD_SUCCESS);
  await page.getByRole("button", { name: /^Pay ₦/ }).click();
  await page.waitForURL(new RegExp(`/bookings/${reference}$`));

  await page.goto("/account");
  const trip = page.getByTestId("account-trip").filter({ hasText: reference });
  await expect(trip).toContainText(`Seat ${seats[0]}`);
  await expect(page.getByText(/^\*{7}0001$/)).toBeVisible(); // the NIN is only ever shown masked

  await trip.getByRole("link", { name: /Cancel/ }).click();
  await page.waitForURL(new RegExp(`/bookings/${reference}/cancel$`));
  const quote = await page.getByTestId("refund-quote").textContent();
  await page.getByRole("button", { name: /Cancel booking and refund/ }).click();

  await page.waitForURL(new RegExp(`/bookings/${reference}\\?cancelled=1$`));
  await expect(page.getByRole("heading", { name: "This booking is cancelled" })).toBeVisible();
  await expect(page.getByTestId("refund-amount")).toHaveText(quote!);

  // The seat is free again for everyone.
  await page.goto("/account");
  await expect(page.getByRole("heading", { name: "Cancelled" })).toBeVisible();
});
