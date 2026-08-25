// Backward-compatible entrypoint. The TypeScript generator is the only owner
// of AI-discovery inference and checked-in artifact output.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const generator = fileURLToPath(
  new URL("./generate-ai-discovery.ts", import.meta.url),
);
const result = spawnSync(
  process.execPath,
  ["--import", "tsx", generator],
  { stdio: "inherit" },
);

if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
