import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createReadStream } from "node:fs";

export async function command(program: string, args: string[], cwd?: string, options: {
  input?: string;
  inputFile?: string;
  env?: NodeJS.ProcessEnv;
  timeout?: number;
  maxBytes?: number;
} = {}) {
  return new Promise<{ ok: boolean; code: number | null; stdout: string; stderr: string }>((resolve, reject) => {
    const proc = spawn(program, args, { cwd, windowsHide: true, shell: false, env: options.env ?? process.env });
    const stdout: Buffer[] = [], stderr: Buffer[] = [];
    let bytes = 0, limit = false;
    const collect = (target: Buffer[]) => (chunk: Buffer) => {
      bytes += chunk.length;
      if (bytes > (options.maxBytes ?? 4_000_000)) { limit = true; proc.kill(); }
      else target.push(chunk);
    };
    proc.stdout.on("data", collect(stdout));
    proc.stderr.on("data", collect(stderr));
    proc.stdin.on("error", () => {});
    const timer = setTimeout(() => proc.kill(), options.timeout ?? 60_000);
    proc.once("error", error => { clearTimeout(timer); reject(error); });
    proc.once("close", code => {
      clearTimeout(timer);
      resolve({ ok: code === 0 && !limit, code, stdout: Buffer.concat(stdout).toString(), stderr: limit ? "Output exceeded the workspace limit." : Buffer.concat(stderr).toString() });
    });
    if (options.inputFile) {
      const reader = createReadStream(options.inputFile);
      reader.on("error", error => { proc.kill(); reject(error); });
      proc.on("close", () => reader.destroy());
      reader.pipe(proc.stdin);
    } else proc.stdin.end(options.input);
  });
}

export async function runWorkspaceCI(folder: string, commit: string, testFile: string, mode: "red" | "green") {
  const scratch = await fs.mkdtemp(path.join(os.tmpdir(), "opendesk-ci-"));
  const archive = path.join(scratch, "tree.tar");
  const volume = "opendesk-" + randomUUID();
  const limits = ["--cap-drop=ALL", "--security-opt=no-new-privileges", "--memory=2g", "--cpus=2", "--pids-limit=256"];
  const skipped = { ok: false, output: "Check has not run." };
  const results = { lint: skipped, tests: skipped, acceptance: skipped };
  const image = "node:22-bookworm-slim";
  let created = false;
  const run = async (args: string[], inputFile?: string) => {
    const container = "opendesk-ci-" + randomUUID();
    try {
      const result = await command("docker", ["run", "--rm", "--name", container, ...limits, ...args], undefined, { inputFile, timeout: 240_000 });
      return { ok: result.ok, output: (result.stdout + "\n" + result.stderr).slice(-8000) };
    } finally { await command("docker", ["rm", "-f", container]).catch(() => {}); }
  };
  try {
    const packed = await command("git", ["archive", "--format=tar", "--output", archive, commit], folder);
    if (!packed.ok) throw Error(packed.stderr);
    const made = await command("docker", ["volume", "create", volume]);
    if (!made.ok) throw Error("Start Docker to run repository checks. " + made.stderr);
    created = true;
    // Only the dependency installer gets network access. Repository scripts run offline
    // against a fresh export, without .git, host mounts, credentials, or Docker socket.
    const installed = await run(["-i", "-v", volume + ":/deps", "-w", "/deps", image, "sh", "-ec",
      "tar -xf - package.json package-lock.json && npm ci --ignore-scripts --no-audit --no-fund"], archive);
    if (!installed.ok) throw Error("npm ci failed. " + installed.output);
    const check = async (script: string) => run(["-i", "--network=none", "-v", volume + ":/deps:ro", "-w", "/tmp/project", image,
      "sh", "-ec", "tar -xf - && cp -a /deps/node_modules . && " + script, "opendesk", testFile], archive);
    if (mode === "green") {
      results.lint = await check("npm run lint");
      results.tests = await check("CI=true npm test");
    }
    results.acceptance = await check('./node_modules/.bin/vitest run "$1"');
    if (mode === "red") {
      results.acceptance = { ok: !results.acceptance.ok && /AssertionError|AssertionError\[/.test(results.acceptance.output) && /\b[1-9]\d* failed\b/.test(results.acceptance.output), output: results.acceptance.output };
    }
    return results;
  } finally {
    if (created) await command("docker", ["volume", "rm", volume]).catch(() => {});
    await fs.rm(scratch, { recursive: true, force: true });
  }
}
