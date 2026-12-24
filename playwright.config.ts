import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/browser",
  outputDir: ".private/results",
  workers: 1,
  timeout: 60000,
  reporter: "list",
  use: {
    channel: process.platform === "win32" ? "chrome" : undefined,
    baseURL: "http://127.0.0.1:4311",
    viewport: { width: 1440, height: 960 },
    colorScheme: "light",
    reducedMotion: "reduce",
    launchOptions: {
      args: [
        "--disable-background-networking",
        "--disable-sync",
        "--no-first-run",
      ],
    },
  },
});
