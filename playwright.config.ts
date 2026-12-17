import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  // Orders follow kitchen hours, so open all day while the tests run.
  globalSetup: "./e2e/hours.ts",
  // The tests share one restaurant and its sign-in limits.
  workers: 1,
  use: {
    baseURL: process.env.BASE_URL || "http://127.0.0.1:5173",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
});
