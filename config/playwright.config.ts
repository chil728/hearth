import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "@playwright/test";

const port = process.env.HEARTH_UI_AUDIT === "1" ? 3187 : 3177;
const baseURL = process.env.UI_BASE_URL || `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "../tests/ui",
  snapshotPathTemplate: "{testDir}/baselines/{arg}-{projectName}-{platform}{ext}",
  outputDir: join(tmpdir(), `hearth-playwright-${port}`),
  webServer: process.env.UI_BASE_URL ? undefined : {
    command: `npm run start -- --port ${port}`,
    cwd: process.cwd(),
    url: baseURL + "/login",
  },
  timeout: 60_000,
  workers: 2,
  use: {
    baseURL,
    locale: "zh-TW",
    timezoneId: "Asia/Taipei",
    reducedMotion: "reduce",
    trace: "retain-on-failure",
  },
  expect: { toHaveScreenshot: { animations: "disabled", maxDiffPixelRatio: 0.002 } },
  projects: [
    { name: "domain", testDir: "../tests/domain" },
    { name: "desktop-light", use: { viewport: { width: 1366, height: 900 }, colorScheme: "light" } },
    { name: "mobile-dark", use: { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, colorScheme: "dark" } },
  ],
});
