import { defineConfig } from "@playwright/test";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const port = Number(process.env.ENTYPING_TEST_PORT || 4189);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error("Invalid ENTYPING_TEST_PORT");
const baseURL = `http://127.0.0.1:${port}/entyping-enhanced/`;

export default defineConfig({
  testDir: ".",
  workers: 1,
  testMatch: "**/*.spec.mjs",
  outputDir: join(tmpdir(), "entyping-enhanced-browser", String(process.pid)),
  reporter: "list",
  use: {
    baseURL,
    browserName: "chromium",
    viewport: { width: 1280, height: 850 },
    timezoneId: "Asia/Tokyo",
    locale: "en-US",
    trace: "retain-on-failure",
  },
  webServer: {
    cwd: root,
    command: `python3 tests/browser/serve.py ${port}`,
    url: baseURL,
    reuseExistingServer: false,
  },
});
