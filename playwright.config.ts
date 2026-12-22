import { defineConfig } from "@playwright/test";

// Ports and a database of the tests' own, so they can run beside the app.
const webPort = "5181";
const address = `http://localhost:${webPort}`;

export default defineConfig({
  testDir: "e2e",
  // The tests share one database.
  workers: 1,
  reporter: "list",
  use: {
    baseURL: address,
    channel: "chrome",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node e2e/start-app.mjs",
    url: `${address}/api/health`,
    env: { SUPPORT_WEB_PORT: webPort, SUPPORT_API_PORT: "8781" },
    timeout: 180_000,
    // Gives the script time to stop the backend and the frontend.
    gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
  },
});
