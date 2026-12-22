// Starts the backend and the frontend together, and prints the app's address when both are ready.
import { createServer } from "node:net";
import { join } from "node:path";
import { root, setup, stop } from "./setup.mjs";

const webPort = process.env.SUPPORT_WEB_PORT ?? "5180";
const apiPort = process.env.SUPPORT_API_PORT ?? "8780";
const address = `http://localhost:${webPort}`;

/** @param {string} port @param {string} host @returns {Promise<boolean>} */
function isFree(port, host) {
  return new Promise((resolve) => {
    const server = createServer();
    server.once("error", (/** @type {NodeJS.ErrnoException} */ error) => resolve(error.code !== "EADDRINUSE"));
    server.listen({ port: Number(port), host }, () => server.close(() => resolve(true)));
  });
}

/** @param {string} url */
function answers(url) {
  return fetch(url).then(
    (response) => response.ok,
    () => false,
  );
}

for (const port of [webPort, apiPort]) {
  if (!(await isFree(port, "127.0.0.1")) || !(await isFree(port, "::1"))) {
    stop(`Port ${port} is already in use. Support may be running already at ${address}`);
  }
}

setup();

const { default: concurrently } = await import("concurrently");
const { result } = concurrently(
  [
    {
      name: "backend",
      command: `uv run --locked uvicorn support.main:create_app --factory --port ${apiPort} --log-level warning --reload --reload-dir backend`,
      cwd: root,
    },
    { name: "frontend", command: "npm run dev --silent", cwd: join(root, "frontend") },
  ],
  { killOthersOn: ["failure", "success"], prefixColors: ["cyan", "green"] },
);

let stopped = false;
result.then(
  () => (stopped = true),
  () => {
    stopped = true;
    process.exitCode = 1;
  },
);

// The backend goes first, because the frontend reports an error for each request it can't pass on.
for (const url of [`http://127.0.0.1:${apiPort}/api/health`, address]) {
  while (!stopped && !(await answers(url))) {
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
}
if (!stopped) console.log(`\nAccountable Support is ready. Open ${address}\nPress Ctrl+C to stop.\n`);
