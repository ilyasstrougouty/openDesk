import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

import { getSandboxRootDir, resolveSandboxPath } from "@/harness/runtime/sandbox";
import {
  HarnessRuntimeInfoSchema,
  type HarnessRuntimeInfo,
} from "@/mission/types";

export function detectHarnessRuntime(): HarnessRuntimeInfo {
  const versionResult = spawnSync("codex", ["--version"], {
    encoding: "utf8",
    timeout: 5000,
    shell: process.platform === "win32",
  });

  const codexAvailable = !versionResult.error && versionResult.status === 0;
  const liveCodexEnabled = process.env.OPENDESK_ENABLE_LIVE_CODEX === "1";
  const githubTokenConfigured = Boolean(process.env.GITHUB_PAT_TOKEN?.trim());
  const mode = codexAvailable && liveCodexEnabled ? "live" : "simulation";

  return HarnessRuntimeInfoSchema.parse({
    codexAvailable,
    liveCodexEnabled,
    githubTokenConfigured,
    mode,
    sandboxRoot: getSandboxRootDir(),
  });
}

export function cloneOrUpdateSandbox(
  repoUrl: string,
  repoFullName: string,
): { path: string; ready: boolean; message: string } {
  const sandboxPath = resolveSandboxPath(repoFullName);
  const gitDir = path.join(sandboxPath, ".git");

  if (fs.existsSync(gitDir)) {
    return {
      path: sandboxPath,
      ready: true,
      message: `Sandbox repository already cloned at ${sandboxPath}.`,
    };
  }

  fs.mkdirSync(path.dirname(sandboxPath), { recursive: true });

  const cloneResult = spawnSync(
    "git",
    ["clone", "--depth", "1", repoUrl, sandboxPath],
    {
      encoding: "utf8",
      timeout: 30000,
    },
  );

  if (!cloneResult.error && cloneResult.status === 0) {
    return {
      path: sandboxPath,
      ready: true,
      message: `Cloned ${repoFullName} into ${sandboxPath}.`,
    };
  }

  const failureReason =
    cloneResult.stderr?.trim() ||
    cloneResult.error?.message ||
    "git clone failed.";
  return {
    path: sandboxPath,
    ready: false,
    message: failureReason,
  };
}

export function runSandboxCommand(
  sandboxDir: string,
  command: string,
  timeoutMs = 30000,
): { exitCode: number; stdout: string; stderr: string; durationMs: number } {
  const startedAt = Date.now();
  const result = spawnSync(command, {
    cwd: sandboxDir,
    shell: true,
    encoding: "utf8",
    timeout: timeoutMs,
  });

  const durationMs = Math.max(0, Date.now() - startedAt);
  const exitCode = typeof result.status === "number" ? result.status : 1;
  const stdout = result.stdout ?? "";
  const stderr = result.stderr || result.error?.message || "";

  return {
    exitCode,
    stdout,
    stderr,
    durationMs,
  };
}

export function enforceLockedTestFile(
  sandboxDir: string,
  lockedTestFile: string,
): { intact: boolean; message: string } {
  const statusResult = spawnSync(
    "git",
    ["status", "--porcelain", "--", lockedTestFile],
    {
      cwd: sandboxDir,
      encoding: "utf8",
      timeout: 10000,
    },
  );

  if (statusResult.error || statusResult.status !== 0) {
    return {
      intact: false,
      message:
        statusResult.stderr?.trim() ||
        statusResult.error?.message ||
        `Unable to inspect git status for locked test file "${lockedTestFile}".`,
    };
  }

  const statusOutput = (statusResult.stdout ?? "").trim();
  if (!statusOutput) {
    return {
      intact: true,
      message: `Locked test file "${lockedTestFile}" is intact.`,
    };
  }

  spawnSync("git", ["checkout", "--", lockedTestFile], {
    cwd: sandboxDir,
    encoding: "utf8",
    timeout: 10000,
  });

  return {
    intact: false,
    message: `Locked test file "${lockedTestFile}" was modified (${statusOutput}) and has been restored.`,
  };
}

export function runHeadlessCodexThread(options: {
  sandboxDir: string;
  prompt: string;
  readOnly?: boolean;
}): { usedLiveCodex: boolean; output: string } {
  const runtime = detectHarnessRuntime();
  if (runtime.mode !== "live") {
    return {
      usedLiveCodex: false,
      output:
        "Live Codex execution is disabled or unavailable; using deterministic simulation harness.",
    };
  }

  const sandboxMode = options.readOnly ? "read-only" : "workspace-write";
  const result = spawnSync(
    "codex",
    ["exec", "--sandbox", sandboxMode, options.prompt],
    {
      cwd: options.sandboxDir,
      encoding: "utf8",
      timeout: 120000,
      shell: process.platform === "win32",
    },
  );

  if (!result.error && result.status === 0) {
    return {
      usedLiveCodex: true,
      output: (result.stdout ?? "").trim(),
    };
  }

  return {
    usedLiveCodex: false,
    output: (
      result.stderr ||
      result.error?.message ||
      "Headless Codex thread failed; falling back to simulation."
    ).trim(),
  };
}
