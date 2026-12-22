// Starts the app on a new database, which is deleted with the computer's temporary files.
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.SUPPORT_DB = join(mkdtempSync(join(tmpdir(), "support-e2e-")), "support.db");
await import("../scripts/dev.mjs");
