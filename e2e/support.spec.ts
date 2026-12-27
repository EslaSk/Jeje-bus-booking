import { expect, test, type Page } from "@playwright/test";
import { skipIntro } from "./helpers";
import { E2E_PASSENGER } from "./passenger";

// The seeded demo operator (local or seeded databases only; see operator.spec.ts).
const OPERATOR = { email: "operator@jeje.test", password: "jeje-demo-operator" };

test.beforeEach(async ({ page }) => {
  await skipIntro(page);
});

test("the help page lists contact options and lost property", async ({ page }) => {
  await page.goto("/help");
  await expect(page.getByRole("heading", { name: "Help and contact", level: 1 })).toBeVisible();
  await expect(page.getByTestId("whatsapp-link")).toHaveAttribute("href", /^https:\/\/wa\.me\/\d+/);
  await expect(page.getByText(/placeholders, not real lines/)).toBeVisible();
  await page.getByText("Can I cancel? How much do I get back?").click();
  await expect(page.getByText(/100% back/)).toBeVisible();
  await page.getByRole("link", { name: "Report lost property" }).click();
  await expect(page).toHaveURL(/\/sign-in\?next=/);
});

async function signInFromRedirect(page: Page) {
  await page.getByLabel("Email").fill(E2E_PASSENGER.email);
  await page.getByLabel("Password").fill(E2E_PASSENGER.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

/** Signs in, sends a lost-property report, and returns the conversation URL. */
async function reportLostBag(page: Page, subject: string): Promise<string> {
  await page.goto("/account/messages/new?topic=lost_item");
  await signInFromRedirect(page);
  await page.waitForURL(/\/account\/messages\/new\?topic=lost_item/);
  const main = page.locator("main:visible");
  await expect(main.getByLabel("What is it about?")).toHaveValue("lost_item");
  await main.getByLabel("Title").fill(subject);
  await main.getByLabel("Message").fill("A black backpack under seat 4B, with a blue water bottle.");
  await main.getByRole("button", { name: "Send message" }).click();
  await page.waitForURL(/\/account\/messages\/[0-9a-f-]{36}\?sent=1$/);
  await expect(main.getByRole("status")).toContainText("Message sent");
  await expect(main.getByText("Waiting for Jeje")).toBeVisible();
  return page.url().split("?")[0];
}

const subjectFor = (kind: string) => `${kind} ${test.info().project.name} ${Date.now().toString(36)}`;

test("a passenger reports lost property, sees it listed, and closes it", async ({ page }) => {
  const subject = subjectFor("Lost bag");
  const threadUrl = await reportLostBag(page, subject);
  const main = page.locator("main:visible");

  await page.goto("/account/messages");
  await expect(main.getByTestId("thread-list")).toContainText(subject);
  await page.goto(threadUrl);
  await main.getByRole("button", { name: /close this conversation/ }).click();
  await expect(main.getByText("Closed", { exact: true })).toBeVisible();
});

test("the team replies from the operator inbox and the passenger reads it", async ({ page, browser }) => {
  test.skip(!!process.env.E2E_SKIP_OPERATOR, "no demo operator in this database");
  const subject = subjectFor("Left phone");
  const threadUrl = await reportLostBag(page, subject);
  const main = page.locator("main:visible");

  const opContext = await browser.newContext();
  const op = await opContext.newPage();
  await skipIntro(op);
  await op.goto("/operator/login?next=%2Foperator%2Finbox");
  await op.getByLabel("Email").fill(OPERATOR.email);
  await op.getByLabel("Password").fill(OPERATOR.password);
  await op.getByRole("button", { name: "Sign in" }).click();
  await op.waitForURL(/\/operator\/inbox$/);
  const opMain = op.locator("main:visible");
  await opMain.getByTestId("inbox-list").getByRole("link", { name: new RegExp(subject) }).click();
  await opMain.getByLabel("Reply to the passenger").fill("Found it. Collect it at the arrival terminal desk.");
  await opMain.getByRole("button", { name: "Send reply" }).click();
  await expect(opMain.getByTestId("support-messages")).toContainText("Found it. Collect it");
  await opContext.close();

  await page.goto("/account");
  await expect(page.getByTestId("account-messages")).toContainText(/Messages\s*\d+/);
  await page.goto(threadUrl);
  await expect(main.getByTestId("support-messages")).toContainText("Found it. Collect it");
  await expect(main.getByText("Jeje replied")).toBeVisible();
});
