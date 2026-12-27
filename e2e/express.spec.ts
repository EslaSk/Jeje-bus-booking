import { expect, test, type Page } from "@playwright/test";
import { fillCard, skipIntro, TEST_CARD_SUCCESS } from "./helpers";
import { E2E_PASSENGER } from "./passenger";

// The seeded demo operator (local or seeded databases only; see operator.spec.ts).
const OPERATOR = { email: "operator@jeje.test", password: "jeje-demo-operator" };

test.beforeEach(async ({ page }) => {
  await skipIntro(page);
});

/** Quote, pick a bus, sign in, fill the form, pay. Returns the parcel and collection codes. */
async function sendParcel(page: Page): Promise<{ code: string; collection: string }> {
  await page.goto("/express");
  const main = page.locator("main:visible");
  await main.getByLabel("From", { exact: true }).selectOption("Lagos");
  await main.getByLabel("To", { exact: true }).selectOption("Ibadan");
  await main.getByTestId("parcel-quote-form").getByText("Small", { exact: true }).click();
  await main.getByLabel("Weight (kg)").fill("3");
  await main.getByRole("button", { name: "Get a price" }).click();
  await page.waitForURL(/\/express\?.*size=small/);
  await expect(main.getByTestId("parcel-price")).toContainText("Total");
  await main.getByTestId("parcel-trips").getByRole("link").first().click();

  await page.waitForURL(/\/sign-in\?next=/);
  await page.getByLabel("Email").fill(E2E_PASSENGER.email);
  await page.getByLabel("Password").fill(E2E_PASSENGER.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(/\/express\/send\?/);

  await main.getByLabel("What's inside").fill("Two pairs of shoes");
  await main.getByLabel("Receiver's name").fill("Bola Ade");
  await main.getByLabel("Receiver's phone").fill("0802 555 0199");
  await main.getByRole("button", { name: /^Continue to payment/ }).click();
  await expect(main.getByText("Confirm the parcel has none of the items listed.")).toBeVisible();
  await main.getByLabel("My parcel has none of these items").check();
  await main.getByRole("button", { name: /^Continue to payment/ }).click();

  await page.waitForURL(/\/express\/parcels\/JX-[A-Z0-9]{6}\/pay$/);
  const code = (await main.getByTestId("parcel-code").textContent())!.trim();
  await expect(page.getByTestId("demo-banner")).toContainText("Demo mode");
  await fillCard(page, TEST_CARD_SUCCESS);
  await main.getByRole("button", { name: /^Pay ₦/ }).click();
  await expect(main.getByTestId("payment-success")).toContainText(code);

  await page.waitForURL(new RegExp(`/express/parcels/${code}$`));
  await expect(main.getByTestId("parcel-status")).toHaveText("Booked: drop it off");
  const collection = (await main.getByTestId("collection-code").textContent())!.trim();
  expect(collection).toMatch(/^\d{4}$/);
  return { code, collection };
}

test("a passenger sends a parcel, pays, and anyone can track it without seeing names", async ({ page }) => {
  const { code } = await sendParcel(page);
  const main = page.locator("main:visible");

  await page.goto("/account");
  await expect(main.getByTestId("account-parcels")).toContainText(code);

  await page.goto(`/express/track?code=${code.toLowerCase()}`);
  const tracked = main.getByTestId("tracked-parcel");
  await expect(tracked).toContainText("Lagos → Ibadan");
  await expect(tracked).toContainText("Booked and paid");
  await expect(tracked).not.toContainText("Bola");

  await page.goto("/express/track?code=JX-ZZZZZZ");
  await expect(main.getByRole("alert")).toContainText("couldn't find a parcel");
});

test("the terminal moves a parcel along and hands it over with the collection code", async ({ page, browser }) => {
  test.skip(!!process.env.E2E_SKIP_OPERATOR, "no demo operator in this database");
  const { code, collection } = await sendParcel(page);

  const ctx = await browser.newContext();
  const op = await ctx.newPage();
  await skipIntro(op);
  await op.goto(`/operator/parcels?code=${code}`);
  await op.getByLabel("Email").fill(OPERATOR.email);
  await op.getByLabel("Password").fill(OPERATOR.password);
  await op.getByRole("button", { name: "Sign in" }).click();
  await op.waitForURL(/\/operator\/parcels\?code=/);
  const row = op.locator("main:visible section[aria-labelledby='found-title']").getByTestId("parcel-row");
  await expect(row).toContainText("Bola Ade");

  for (const [action, status] of [
    ["Received at the counter", "At the departure terminal"],
    ["Loaded on the bus", "On the bus"],
    ["Arrived, ready to collect", "Ready to collect"],
  ] as const) {
    await row.getByRole("button", { name: action }).click();
    await expect(row).toContainText(status);
  }
  await row.getByLabel(/Collection code/).fill(collection === "0000" ? "1111" : "0000");
  await row.getByRole("button", { name: "Hand over to the receiver" }).click();
  await expect(row.getByRole("alert")).toContainText("doesn't match");
  await row.getByLabel(/Collection code/).fill(collection);
  await row.getByRole("button", { name: "Hand over to the receiver" }).click();
  await expect(row).toContainText("Collected");
  await ctx.close();

  await page.goto(`/express/track?code=${code}`);
  await expect(page.locator("main:visible").getByTestId("tracked-parcel")).toContainText("Collected by the receiver");
});
