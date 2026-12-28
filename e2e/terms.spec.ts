import { expect, test } from "@playwright/test";
import { skipIntro } from "./helpers";

test.beforeEach(async ({ page }) => {
  await skipIntro(page);
});

test("the Terms and Privacy pages are public and linked from the footer", async ({ page }) => {
  await page.goto("/terms");
  const main = page.locator("main:visible");
  await expect(main.getByRole("heading", { level: 1 })).toHaveText("Terms and Conditions");
  await expect(main.getByText(/100% of what you paid/)).toBeVisible();
  await main.getByRole("link", { name: "Privacy Policy" }).click();
  await page.waitForURL(/\/privacy$/);
  await expect(main.getByText(/Nigeria Data Protection Act 2023/).first()).toBeVisible();
  await expect(page.getByRole("contentinfo").getByRole("link", { name: "Terms", exact: true })).toBeVisible();
  await expect(page.getByRole("contentinfo").getByRole("link", { name: /operator/i })).toHaveCount(0);
});

test("creating an account asks the passenger to agree to the terms in a pop-up first", async ({ page }) => {
  await page.goto("/register");
  const form = page.getByTestId("register-form");

  // Missing details: the server explains, and no pop-up appears.
  await form.getByRole("button", { name: "Create account" }).click();
  await expect(form.getByText(/valid email/)).toBeVisible();
  await expect(page.getByTestId("terms-dialog")).not.toBeVisible();

  await form.getByLabel("Full name").fill("Terms Tester");
  await form.getByLabel("Email").fill("terms-tester@example.com");
  await form.getByLabel("Password").fill("a-long-password");
  await form.getByRole("button", { name: "Create account" }).click();

  const dialog = page.getByTestId("terms-dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "Terms and Privacy Policy" })).toBeVisible();
  await dialog.getByRole("button", { name: "I agree, create account" }).click();
  await expect(dialog.getByText("Tick the box to agree before creating your account.")).toBeVisible();
  await expect(page).toHaveURL(/\/register/);

  await dialog.getByLabel(/I have read and agree/).check();
  await expect(dialog.getByText("Tick the box to agree")).toHaveCount(0);
  // Stop here so test runs don't create real accounts. Going back keeps the details.
  await dialog.getByRole("button", { name: "Back" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(form.getByLabel("Email")).toHaveValue("terms-tester@example.com");
});

test("after registering, the sign-in page says it worked", async ({ page }) => {
  await page.goto("/sign-in?notice=registered");
  await expect(page.getByTestId("sign-in-notice")).toHaveText(/Registration successful/);
});
