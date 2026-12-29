import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  use: {
    baseURL: process.env.TEST_URL,
    channel: process.platform === "win32" ? "msedge" : undefined,
    viewport: { width: 390, height: 844 },
  },
});
