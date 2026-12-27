import { expect, test } from "@playwright/test";
import { fillCard, holdAndGoToPayment, openFirstTrip, pickSeats, skipIntro, TEST_CARD_SUCCESS } from "./helpers";

test.beforeEach(async ({ page }) => {
  await skipIntro(page);
});

test("a passenger shares their trip and family can follow it without an account", async ({ page, browser }) => {
  await openFirstTrip(page, "Lagos", "Ibadan");
  await pickSeats(page, 1);
  const reference = await holdAndGoToPayment(page);
  await fillCard(page, TEST_CARD_SUCCESS);
  await page.getByRole("button", { name: /^Pay ₦/ }).click();
  await page.waitForURL(new RegExp(`/bookings/${reference}$`));

  const share = page.locator("main:visible").getByTestId("share-trip");
  await share.getByRole("button", { name: "Make a share link" }).click();
  const url = await share.getByTestId("share-url").inputValue();
  expect(url).toMatch(/\/share\/[0-9a-f]{32}$/);
  await expect(share.getByRole("link", { name: "Send on WhatsApp" })).toHaveAttribute("href", /^https:\/\/wa\.me\/\?text=/);

  // Someone with the link, signed out, on another device.
  const family = await browser.newContext();
  const other = await family.newPage();
  await skipIntro(other);
  await other.goto(url);
  await expect(other.getByTestId("share-title")).toHaveText("Lagos → Ibadan");
  await expect(other.getByText("Shared with you by Ada")).toBeVisible();
  await expect(other.getByTestId("live-trip")).toContainText("plate");
  await expect(other.locator("main")).not.toContainText("Obi"); // first name only
  await expect(other.getByRole("link", { name: "112" })).toHaveAttribute("href", "tel:112");

  await share.getByRole("button", { name: "Stop sharing" }).click();
  await expect(share.getByRole("button", { name: "Make a share link" })).toBeVisible();
  await other.reload();
  await expect(other.getByTestId("share-gone")).toBeVisible();
  await family.close();
});
