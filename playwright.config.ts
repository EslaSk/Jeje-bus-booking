import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests. They need the app running against a seeded database
 * (`npm run db:reset` loads supabase/seed.sql).
 *
 *   npm run test:e2e                                  # starts `npm run dev` on :3000
 *   PLAYWRIGHT_BASE_URL=http://127.0.0.1:3100 npm run test:e2e   # use a server you started
 */
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";

export default defineConfig({
  testDir: "./e2e",
  // Creates the confirmed test passenger account that booking needs.
  globalSetup: "./e2e/global-setup.ts",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  // One worker: every test books seats in the same seeded database, so parallel runs would race for seats.
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : { command: "npm run dev", url: baseURL, reuseExistingServer: true, timeout: 120_000 },
});
