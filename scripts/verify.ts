import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const decoder = new TextDecoder("utf-8", { fatal: true });
for (const entry of fs.readdirSync("src", { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !/\.(?:tsx?|css)$/.test(entry.name)) continue;
  const file = path.join(entry.parentPath, entry.name);
  try {
    decoder.decode(fs.readFileSync(file));
  } catch {
    console.error("[verify] Invalid UTF-8 in " + file + ". Save the source as UTF-8 and rerun verification.");
    process.exit(1);
  }
}

const steps: Array<{ name: string; command: string }> = [
  { name: "typecheck", command: "npm run typecheck" },
  { name: "lint", command: "npm run lint" },
  { name: "arch-lint", command: "npm run arch-lint" },
  { name: "test", command: "npm test" },
  { name: "doc-garden", command: "npm run doc-garden" },
];

for (const step of steps) {
  console.log(`\n=== [verify] ${step.name} ===`);
  const result = spawnSync(step.command, {
    stdio: "inherit",
    shell: true,
  });
  if (result.status !== 0) {
    console.error(`\n[verify] FAILED at step "${step.name}". Fix the error above and re-run "npm run verify".`);
    process.exit(result.status ?? 1);
  }
}

console.log("\n[verify] ALL CHECKS PASSED.");
