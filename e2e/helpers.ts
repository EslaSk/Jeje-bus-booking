import { expect, type Page } from "@playwright/test";

export const TEST_CARD_SUCCESS = "4111 1111 1111 1111";
export const TEST_CARD_DECLINED = "4000 0000 0000 0002";

const lagosDate = (daysAhead: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date(Date.now() + daysAhead * 864e5));

/** Skip the first-visit intro so tests start on the page itself. */
export async function skipIntro(page: Page) {
  await page.addInitScript(() => sessionStorage.setItem("jeje:intro-seen", "1"));
}

/** Searches a route and opens the first bookable trip in the next few days. */
export async function openFirstTrip(page: Page, from: string, to: string) {
  for (let day = 1; day <= 4; day++) {
    await page.goto(`/search?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&date=${lagosDate(day)}`);
    await page.locator("article, main section[aria-live]").first().waitFor();
    const link = page.getByRole("link", { name: /Choose seats on the/ }).first();
    if (await link.count()) {
      await link.click();
      await page.locator("button[data-seat]").first().waitFor();
      return;
    }
  }
  throw new Error(`No bookable ${from} to ${to} trip in the next four days. Is the database seeded?`);
}

/** Picks `count` available seats and returns their numbers. */
export async function pickSeats(page: Page, count: number): Promise<string[]> {
  const seats: string[] = [];
  for (let i = 0; i < count; i++) {
    const seat = page.locator('button[data-seat][data-state="available"]').first();
    const number = (await seat.getAttribute("data-seat"))!;
    await seat.click();
    await expect(page.locator(`button[data-seat="${number}"]`)).toHaveAttribute("data-state", "selected");
    seats.push(number);
  }
  return seats;
}

/** From a seat selection: hold, fill passenger details, and open the payment page. */
export async function holdAndGoToPayment(page: Page) {
  await page.getByRole("button", { name: /^Continue$/ }).filter({ visible: true }).first().click();
  await page.waitForURL(/\/book\/JJ-[A-Z0-9]{6}$/);
  const reference = page.url().split("/").pop()!;

  await page.getByLabel("Full name").fill("Ada Obi");
  await page.getByLabel("Phone (+234)").fill("0803 123 4567");
  await page.getByLabel("Email").fill("ada@example.com");
  await page.getByRole("button", { name: "Save details" }).click();
  await expect(page.getByText("Details saved to your tickets")).toBeVisible();

  await page.getByRole("link", { name: "Continue to payment" }).click();
  await page.waitForURL(new RegExp(`/book/${reference}/pay$`));
  await expect(page.getByTestId("demo-banner")).toContainText("Demo mode: no money is charged.");
  return reference;
}

export async function fillCard(page: Page, number: string) {
  await page.getByLabel("Card number").fill(number);
  await page.getByLabel("Expiry (MM/YY)").fill("12/39");
  await page.getByLabel("CVV").fill("123");
}
