import { expect, test, type Page } from "@playwright/test";
import { skipIntro } from "./helpers";

// Seed data: the demo operator and a Lagos to Ibadan minibus.
const OPERATOR = { email: "operator@jeje.test", password: "jeje-demo-operator" };
const PLATE = "KJA-214HA";

const lagosDate = (daysAhead: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date(Date.now() + daysAhead * 864e5));

// These need the seeded demo operator, which only exists in a local or seeded
// database. Against the live site, set E2E_SKIP_OPERATOR=1.
test.skip(!!process.env.E2E_SKIP_OPERATOR, "no demo operator in this database");

test.beforeEach(async ({ page }) => {
  await skipIntro(page);
});

async function signIn(page: Page, password = OPERATOR.password) {
  await page.getByLabel("Email").fill(OPERATOR.email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("the console is locked until an operator signs in", async ({ page }) => {
  await page.goto("/operator/trips");
  await expect(page).toHaveURL(/\/operator\/login\?next=%2Foperator%2Ftrips$/);

  await signIn(page, "not-the-password");
  await expect(page.locator("main").getByRole("alert")).toContainText("Email or password is incorrect.");

  await signIn(page);
  await expect(page).toHaveURL(/\/operator\/trips$/);
  await expect(page.getByRole("heading", { name: "Trips", level: 1 })).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/operator\/login\?error=signed-out$/);
  await page.goto("/operator");
  await expect(page).toHaveURL(/\/operator\/login/);
});

test("an operator schedules a trip, passengers can find it, and the operator deletes it", async ({ page }) => {
  // A random late slot in a week of its own per project: the vehicle needs an
  // hour's turnaround between trips, so parallel projects must not share a night.
  const week = test.info().project.name.includes("phone") ? 14 : 7;
  const date = lagosDate(week + Math.floor(Math.random() * 7));
  const time = `23:${String(10 + Math.floor(Math.random() * 50)).padStart(2, "0")}`;

  await page.goto("/operator/login");
  await signIn(page);
  await expect(page.getByRole("heading", { name: /Good to see you/ })).toBeVisible();

  await page.goto(`/operator/trips/new?date=${date}`);
  await page.getByLabel("Route", { exact: true }).selectOption({ label: "Lagos → Ibadan" });
  const vehicle = await page.getByLabel("Vehicle", { exact: true }).locator("option", { hasText: PLATE }).getAttribute("value");
  await page.getByLabel("Vehicle", { exact: true }).selectOption(vehicle!);
  await page.getByLabel("Departure time (Lagos)").fill(time);
  await page.getByLabel("Price per seat (₦)").fill("6,250");
  await page.getByRole("button", { name: "Add trip" }).click();

  await expect(page).toHaveURL(/\/operator\/trips\/[0-9a-f-]{36}\?saved=1$/);
  const tripPage = page.url().split("?")[0];
  const main = page.locator("main:visible");
  await expect(main.getByRole("status")).toContainText("Trip saved.");
  await expect(main.getByText(`· ${time}`)).toBeVisible();
  await expect(page.locator('button[data-seat][data-state="available"]')).toHaveCount(18);

  // Passengers see it in search straight away.
  const passenger = await page.context().newPage();
  await passenger.goto(`/search?from=Lagos&to=Ibadan&date=${date}`);
  await expect(passenger.getByText("₦6,250").first()).toBeVisible();
  await passenger.close();

  // Post a delay: it shows as the trip's status.
  await page.goto(tripPage);
  const updates = main.getByTestId("trip-update-form");
  await updates.getByText("Delayed", { exact: true }).click();
  await updates.getByLabel("Delay (minutes)").fill("30");
  await updates.getByLabel("Message (optional)").fill("Waiting for a connecting coach");
  await updates.getByRole("button", { name: "Post update" }).click();
  await expect(main.getByTestId("operator-trip-status")).toHaveText("Delayed 30 min");

    // Clean up through the console.
  await page.goto(tripPage);
  await main.getByRole("button", { name: "Delete trip" }).click();
  await main.getByRole("button", { name: "Yes, delete trip" }).click();
  await expect(page).toHaveURL(new RegExp(`/operator/trips\\?deleted=1&date=${date}$`));
  await expect(main.getByText("Trip deleted.")).toBeVisible();
});

test("the owner sees the schedule rules and manages drivers", async ({ page }) => {
  await page.goto("/operator/login");
  await signIn(page);
  await expect(page.getByTestId("operator-role")).toHaveText("Owner");

  await page.goto("/operator/settings");
  const main = page.locator("main:visible");
  await expect(main.getByRole("heading", { name: "Schedule rules", level: 1 })).toBeVisible();
  await expect(main.getByLabel("Rest in any 24 hours (minutes)")).toHaveValue(/^\d+$/);

  const licence = `E2E${Date.now().toString(36).toUpperCase()}`;
  await page.goto("/operator/drivers/new");
  await main.getByLabel("Full name").fill(`Tunde ${licence}`);
  await main.getByLabel("Phone").fill("0803 123 4567");
  await main.getByLabel("Driver's licence number").fill(licence);
  await main.getByLabel("Years driving").fill("9");
  await main.getByRole("button", { name: "Add driver" }).click();
  await expect(page).toHaveURL(/\/operator\/drivers\?saved=/);
  const card = main.getByTestId("driver-list").getByRole("link", { name: new RegExp(`Tunde ${licence}`) });
  await expect(card).toBeVisible();

  await card.click();
  await main.getByRole("button", { name: "Delete driver" }).click();
  await main.getByRole("button", { name: "Yes, delete driver" }).click();
  await expect(page).toHaveURL(/\/operator\/drivers\?deleted=1$/);
});
