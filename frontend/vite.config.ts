import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const webPort = Number(process.env.SUPPORT_WEB_PORT ?? 5180);
const apiPort = Number(process.env.SUPPORT_API_PORT ?? 8780);

export default defineConfig({
  plugins: [react()],
  logLevel: "warn",
  server: {
    port: webPort,
    strictPort: true,
    proxy: { "/api": `http://127.0.0.1:${apiPort}` },
  },
  test: {
    environment: "jsdom",
    setupFiles: "./src/test-setup.ts",
  },
});
