import { expect, test } from "@playwright/test";
import { holdAndGoToPayment, openFirstTrip, pickSeats, skipIntro } from "./helpers";

test.beforeEach(async ({ page }) => {
  await skipIntro(page);
});

test("pay with OPay (demo) and download the PDF boarding passes", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (req) => sent.push(`${req.url()} ${req.postData() ?? ""}`));

  await openFirstTrip(page, "Abuja", "Kano");
  const seats = await pickSeats(page, 2);
  const reference = await holdAndGoToPayment(page);
  const main = page.locator("main:visible");

  await main.getByRole("radio", { name: "OPay" }).check({ force: true });
  await main.getByLabel("OPay phone number").fill("0905 555 1212");
  await main.getByRole("button", { name: /^Send payment request/ }).click();
  await page.waitForURL(new RegExp(`/bookings/${reference}$`));
  const done = page.locator("main:visible");
  await expect(done.getByText("OPay (demo)")).toBeVisible();

  // All seats in one PDF.
  const all = await page.request.get(`/bookings/${reference}/slips`);
  expect(all.status()).toBe(200);
  expect(all.headers()["content-type"]).toBe("application/pdf");
  expect(all.headers()["content-disposition"]).toContain(`Jeje-${reference}-boarding-passes.pdf`);
  expect((await all.body()).subarray(0, 5).toString()).toBe("%PDF-");

  // One seat, from its own ticket card.
  await expect(done.getByTestId("slip-download")).toHaveCount(2);
  const download = page.waitForEvent("download");
  await done.getByTestId("slip-download").first().click();
  expect((await download).suggestedFilename()).toMatch(new RegExp(`^Jeje-${reference}-seat-(${seats.join("|")})\\.pdf$`));

  // The OPay phone number was never sent anywhere.
  expect(sent.filter((s) => /905\s?555\s?1212|9055551212/.test(s))).toEqual([]);

  // Another browser without access can't download them.
  const stranger = await page.context().browser()!.newContext();
  expect((await stranger.request.get(new URL(`/bookings/${reference}/slips`, page.url()).toString())).status()).toBe(404);
  await stranger.close();
});

test("pay with crypto (demo) at the fixed rate", async ({ page }) => {
  await openFirstTrip(page, "Abuja", "Kano");
  await pickSeats(page, 1);
  const reference = await holdAndGoToPayment(page);
  const main = page.locator("main:visible");

  await main.getByRole("radio", { name: "Crypto" }).check({ force: true });
  await expect(main.getByTestId("crypto-amount")).toContainText("USDT");
  await expect(main.getByTestId("crypto-address")).toHaveText(/^DEMO[0-9a-f]{28}$/);
  await main.getByRole("button", { name: "Simulate payment received" }).click();
  await page.waitForURL(new RegExp(`/bookings/${reference}$`));
  await expect(page.locator("main:visible").getByText("Crypto (demo)")).toBeVisible();
});
