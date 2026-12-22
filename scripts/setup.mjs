// Fetches whatever is missing: the npm packages, Python and its packages. Quick when
// there's nothing to do. Uses only what comes with Node, since it runs before the
// packages are there.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export const root = join(import.meta.dirname, "..");

/** @param {string} message @returns {never} */
export function stop(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

/** @param {string} command */
function run(command) {
  // Windows can only find npm through a shell.
  return spawnSync(command, { cwd: root, shell: true, stdio: "inherit" }).status === 0;
}

export function setup() {
  if (Number(process.versions.node.split(".")[0]) < 24) {
    stop(`Support needs Node.js 24 or later, and this is ${process.version}. Get it from https://nodejs.org`);
  }
  if (spawnSync("uv", ["--version"]).error) {
    stop("Support needs uv, which isn't installed. See https://docs.astral.sh/uv/getting-started/installation/");
  }

  // Install again only when the lock file has changed since the last time.
  const marker = join(root, "node_modules", ".installed-lock");
  const lockHash = () =>
    createHash("sha256").update(readFileSync(join(root, "package-lock.json"))).digest("hex");
  if (!existsSync(marker) || readFileSync(marker, "utf8") !== lockHash()) {
    console.log("Fetching the frontend's packages...");
    if (!run("npm install --no-audit --no-fund")) stop("The frontend's packages couldn't be fetched.");
    writeFileSync(marker, lockHash());
  }
  if (!run("uv sync --locked --quiet")) stop("The backend's packages couldn't be fetched.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) setup();
