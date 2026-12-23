import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  timeout: 120000,
  workers: 1,
  // GitHub's shared machines stall now and then. A real fault fails twice.
  retries: process.env.CI ? 1 : 0,
  webServer: [
    {
      command: "node scripts/turn-test.cjs",
      port: 9000,
      reuseExistingServer: true,
    },
    {
      command: "npm run preview -- --port 4173",
      url: "http://127.0.0.1:4173",
      reuseExistingServer: true,
      timeout: 30000,
    },
  ],
  use: {
    // Only the cache test wants it: elsewhere, it would hide requests from the tests.
    serviceWorkers: "block",
    baseURL: "http://127.0.0.1:4173",
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH || undefined,
      args: [
        "--allow-loopback-in-peer-connection",
        "--no-sandbox",
        "--use-gl=angle",
        "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader",
        "--disable-webgpu",
      ],
    },
  },
});
