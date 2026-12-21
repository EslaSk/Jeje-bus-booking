import { expect, test } from "@playwright/test";
import {
  fillCard,
  holdAndGoToPayment,
  openFirstTrip,
  pickSeats,
  skipIntro,
  TEST_CARD_DECLINED,
  TEST_CARD_SUCCESS,
} from "./helpers";

test.beforeEach(async ({ page }) => {
  await skipIntro(page);
});

test("search, pick two seats, pay by card, and get two tickets with different seats", async ({ page }) => {
  // Record everything the browser sends, to prove card details never leave it.
  const sent: string[] = [];
  page.on("request", (req) => sent.push(`${req.url()} ${req.postData() ?? ""}`));

  await openFirstTrip(page, "Abuja", "Kano");
  const seats = await pickSeats(page, 2);
  const reference = await holdAndGoToPayment(page);

  await fillCard(page, TEST_CARD_SUCCESS);
  await page.getByRole("button", { name: /^Pay ₦/ }).click();
  await expect(page.getByRole("button", { name: "Processing…" })).toBeDisabled();
  await expect(page.getByTestId("payment-success").filter({ visible: true })).toContainText(reference);

  await page.waitForURL(new RegExp(`/bookings/${reference}$`));
  // Next keeps recently visited pages mounted but hidden, so look only at the visible page.
  const main = page.locator("main:visible");
  await expect(main.getByRole("heading", { name: "You're booked" })).toBeVisible();
  await expect(main.getByTestId("booking-reference")).toHaveText(reference);

  await expect(main.getByTestId("ticket")).toHaveCount(2);
  const ticketSeats = await main.getByTestId("ticket-seat").allTextContents();
  expect(new Set(ticketSeats).size).toBe(2);
  expect(ticketSeats.sort()).toEqual([...seats].sort());
  const numbers = await main.getByTestId("ticket-number").allTextContents();
  expect(new Set(numbers).size).toBe(2);
  await expect(main.getByRole("img", { name: /QR code for ticket TKT-/ })).toHaveCount(2);
  await expect(main.getByText("Awaiting payment")).toHaveCount(0);

  const leaked = sent.filter((s) => /4111\s?1111|12%2F39|12\/39/.test(s));
  expect(leaked, "card details must not be sent anywhere").toEqual([]);
});

test("a declined card shows an error and the seats stay held", async ({ page, browser }) => {
  await openFirstTrip(page, "Abuja", "Kano");
  const [seat] = await pickSeats(page, 1);
  const reference = await holdAndGoToPayment(page);

  await fillCard(page, TEST_CARD_DECLINED);
  await page.getByRole("button", { name: /^Pay ₦/ }).click();

  const error = page.getByTestId("payment-error");
  await expect(error).toContainText("declined");
  await expect(error).toContainText("Your seats are still held");
  await expect(page).toHaveURL(new RegExp(`/book/${reference}/pay$`));
  await expect(page.getByRole("button", { name: /^Pay ₦/ })).toBeEnabled();

  // Another passenger sees the seat as held, not free and not sold.
  const other = await browser.newPage();
  await skipIntro(other);
  await openFirstTrip(other, "Abuja", "Kano");
  await expect(other.locator(`button[data-seat="${seat}"]`)).toHaveAttribute("data-state", "held");
  await other.close();
});
