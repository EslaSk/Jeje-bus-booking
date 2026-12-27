import { expect, test } from "@playwright/test";
import { skipIntro } from "./helpers";
import { E2E_PASSENGER } from "./passenger";

test.beforeEach(async ({ page }) => {
  await skipIntro(page);
});

test("a passenger sets up a company, makes an invite link, sees the report, and leaves", async ({ page }) => {
  await page.goto("/business");
  const main = page.locator("main:visible");
  await expect(main.getByRole("heading", { level: 1 })).toHaveText("Company travel, in one place");
  await main.getByRole("link", { name: "Sign in to start" }).click();

  await page.waitForURL(/\/sign-in\?next=/);
  await page.getByLabel("Email").fill(E2E_PASSENGER.email);
  await page.getByLabel("Password").fill(E2E_PASSENGER.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(/\/business$/);

  const form = main.getByTestId("company-form");
  await form.getByLabel("Company name").fill("E2E Travel Ltd");
  await form.getByLabel("CAC number (optional)").fill("XY1");
  await form.getByRole("button", { name: "Create company account" }).click();
  await expect(form.getByText(/Use your CAC number/)).toBeVisible();
  await form.getByLabel("CAC number (optional)").fill("RC 1234567");
  await form.getByRole("button", { name: "Create company account" }).click();

  await page.waitForURL(/\/business\?notice=created/);
  await expect(main.getByTestId("company-name")).toHaveText("E2E Travel Ltd");
  await expect(main.getByText("RC1234567")).toBeVisible();
  await expect(main.getByTestId("report-summary")).toContainText("₦0");
  await expect(main.getByTestId("company-members")).toContainText("(you)");

  await main.getByRole("button", { name: "Make an invite link" }).click();
  const invite = main.getByTestId("invite-url").first();
  await expect(invite).toContainText("/business/join/");
  const url = (await invite.textContent())!.trim();

  // The CSV downloads for admins.
  expect((await page.request.get("/business/report?month=nope")).status()).toBe(400);
  const month = await page.evaluate(() => {
    const d = new Date(Date.now() + 3_600_000);
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  });
  const ok = await page.request.get(`/business/report?month=${month}`);
  expect(ok.status()).toBe(200);
  expect(await ok.text()).toContain("Date (Lagos),Type,Reference");

  // The invite page names the company; someone already in a company can't join a second.
  await page.goto(new URL(url).pathname);
  await expect(main.getByTestId("invite-company")).toHaveText("Join E2E Travel Ltd");
  await expect(main.getByText("You're already in E2E Travel Ltd.")).toBeVisible();

  await page.goto("/business");
  page.once("dialog", (d) => d.accept());
  await main.getByRole("button", { name: "Leave company" }).click();
  await page.waitForURL(/\/business\?notice=left/);
  await expect(main.getByTestId("company-form")).toBeVisible();

  // A made-up link says it does not work.
  await page.goto("/business/join/0123456789abcdef0123456789abcdef");
  await expect(main.getByRole("heading", { name: "This invite doesn't work" })).toBeVisible();
});
