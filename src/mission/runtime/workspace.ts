import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import {
  getWorkspaceGateRecord,
  loadWorkspaceQaFixture,
  resolveWorkspaceLocation,
  saveWorkspaceGateRecord,
  type StoredWorkspaceGateRecord,
  type StoredWorkspaceQuestion,
} from "@/mission/repo/workspace-gate-store";
import { markMissionCompleted } from "@/mission/service/mission-service";
import { getWorkbenchSession } from "@/mission/service/workbench-service";
import type {
  MissionWorkbenchSession,
  VerificationGates,
} from "@/mission/types";
import {
  HOOK_BLOCK_MESSAGE,
  WorkspaceActionSchema,
  type WorkspaceAction,
  type WorkspaceCheck,
  type WorkspaceMentorHint,
  type WorkspaceQuestion,
  type WorkspaceState,
} from "@/mission/types/workspace";
import { command, runWorkspaceCI } from "./workspace-ci";

export class WorkspaceGateError extends Error {
  readonly statusCode: 400 | 404 | 409 | 500;

  constructor(message: string, statusCode: 400 | 404 | 409 | 500) {
    super(message);
    this.name = "WorkspaceGateError";
    this.statusCode = statusCode;
  }
}

const MAX_CHANGED_IMPLEMENTATION_FILES = 25;

const FORBIDDEN_BINARY_EXTENSIONS = new Set([
  ".exe",
  ".dll",
  ".so",
  ".dylib",
  ".bin",
  ".zip",
  ".tar",
  ".gz",
  ".tgz",
  ".jar",
  ".war",
  ".pyc",
  ".class",
  ".o",
  ".a",
  ".pem",
  ".key",
  ".p12",
  ".pfx",
]);

function buildPrePushHookScript(): string {
  return [
    "#!/bin/sh",
    `BLOCK_MSG='${HOOK_BLOCK_MESSAGE}'`,
    'APPROVED_FILE=".git/opendesk/approved-sha"',
    'if [ ! -f "$APPROVED_FILE" ]; then',
    "  GIT_DIR_RESOLVED=$(git rev-parse --git-dir 2>/dev/null)",
    '  if [ -n "$GIT_DIR_RESOLVED" ] && [ -f "$GIT_DIR_RESOLVED/opendesk/approved-sha" ]; then',
    '    APPROVED_FILE="$GIT_DIR_RESOLVED/opendesk/approved-sha"',
    "  else",
    "    printf '%s\\n' \"$BLOCK_MSG\" >&2",
    "    exit 1",
    "  fi",
    "fi",
    'APPROVED_SHA=$(tr -d \'\\r\\n \' < "$APPROVED_FILE")',
    "HEAD_SHA=$(git rev-parse HEAD 2>/dev/null | tr -d '\\r\\n ')",
    'if [ -z "$APPROVED_SHA" ] || [ "$APPROVED_SHA" != "$HEAD_SHA" ]; then',
    "  printf '%s\\n' \"$BLOCK_MSG\" >&2",
    "  exit 1",
    "fi",
    'if [ -n "$(git status --porcelain 2>/dev/null)" ]; then',
    "  printf '%s\\n' \"$BLOCK_MSG\" >&2",
    "  exit 1",
    "fi",
    'ZERO_SHA="0000000000000000000000000000000000000000"',
    "while read local_ref local_sha remote_ref remote_sha; do",
    '  if [ -n "$local_sha" ] && [ "$local_sha" != "$ZERO_SHA" ] && [ "$local_sha" != "$APPROVED_SHA" ]; then',
    "    printf '%s\\n' \"$BLOCK_MSG\" >&2",
    "    exit 1",
    "  fi",
    "done",
    "exit 0",
    "",
  ].join("\n");
}

function emptyGates(): VerificationGates {
  return {
    lockedTestUntouched: false,
    diffHygienePassed: false,
    linterPassed: false,
    existingTestsPassed: false,
    acceptanceTestPassed: false,
    comprehensionPassed: false,
  };
}

function defaultPendingChecks(): WorkspaceCheck[] {
  return [
    {
      id: "locked-test",
      label: "Locked Red QA Test Untouched",
      status: "pending",
      output: "",
    },
    {
      id: "diff-hygiene",
      label: "Diff Scope Hygiene",
      status: "pending",
      output: "",
    },
    {
      id: "lint",
      label: "Formatter & Linter",
      status: "pending",
      output: "",
    },
    {
      id: "tests",
      label: "Existing Test Suite",
      status: "pending",
      output: "",
    },
    {
      id: "acceptance",
      label: "Locked Acceptance Test",
      status: "pending",
      output: "",
    },
  ];
}

function normalizeLf(text: string): string {
  return text.replace(/\r\n/g, "\n");
}

function sha256Lf(text: string): string {
  return createHash("sha256")
    .update(normalizeLf(text), "utf8")
    .digest("hex");
}

function normalizeRelativeRepoPath(rawPath: string): string {
  const normalized = rawPath
    .replace(/\\/g, "/")
    .trim()
    .replace(/^(?:\.\/)+/, "")
    .replace(/^\/+/, "");
  const parts = normalized.split("/").filter(Boolean);
  if (
    parts.length === 0 ||
    parts.some((part) => part === "." || part === "..") ||
    parts[0] === ".git"
  ) {
    throw new WorkspaceGateError(
      `Unsafe repository relative file path: "${rawPath}".`,
      400,
    );
  }
  return parts.join("/");
}

function resolveSafeRepoFile(workspacePath: string, relPath: string): string {
  const safeRel = normalizeRelativeRepoPath(relPath);
  const root = path.resolve(workspacePath);
  const resolved = path.resolve(root, safeRel);
  const relative = path.relative(root, resolved);
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new WorkspaceGateError(
      `Path "${relPath}" escapes workspace boundary.`,
      400,
    );
  }
  return resolved;
}

function reconstructLockedTestFromPatch(
  session: MissionWorkbenchSession,
): string {
  const rawLines = normalizeLf(session.redTestPatch).split("\n");
  const hasHunks = rawLines.some((line) => line.startsWith("@@"));
  const extracted: string[] = [];

  if (hasHunks) {
    let insideHunk = false;
    for (const line of rawLines) {
      if (
        line.startsWith("diff --git") ||
        line.startsWith("--- ") ||
        line.startsWith("+++ ")
      ) {
        insideHunk = false;
        continue;
      }
      if (line.startsWith("@@")) {
        insideHunk = true;
        continue;
      }
      if (!insideHunk) continue;
      if (line.startsWith("+")) {
        extracted.push(line.slice(1));
      } else if (line.startsWith(" ")) {
        extracted.push(line.slice(1));
      }
    }
  } else {
    for (const line of rawLines) {
      if (line.startsWith("+") && !line.startsWith("+++")) {
        extracted.push(line.slice(1));
      }
    }
  }

  const joined = extracted.join("\n").trim();
  if (joined.length > 0) {
    return `${joined}\n`;
  }

  return [
    'import { describe, expect, it } from "vitest";',
    "",
    `describe("Issue #${session.issueNumber} locked acceptance test", () => {`,
    `  it("verifies fix for ${session.issueTitle.replace(/"/g, '\\"')}", () => {`,
    `    expect.fail("Implement the fix for issue #${session.issueNumber} to turn this test green.");`,
    "  });",
    "});",
    "",
  ].join("\n");
}

function resolveLockedTestSpec(session: MissionWorkbenchSession): {
  lockedTestFile: string;
  lockedTestContent: string;
  lockedTestSha256: string;
} {
  const fixture = loadWorkspaceQaFixture(
    session.repoFullName,
    session.issueNumber,
  );
  if (fixture) {
    const lockedTestFile = normalizeRelativeRepoPath(fixture.file);
    const lockedTestContent = normalizeLf(fixture.content);
    return {
      lockedTestFile,
      lockedTestContent,
      lockedTestSha256: sha256Lf(lockedTestContent),
    };
  }

  const lockedTestFile = normalizeRelativeRepoPath(session.lockedTestFile);
  const lockedTestContent = normalizeLf(
    reconstructLockedTestFromPatch(session),
  );
  return {
    lockedTestFile,
    lockedTestContent,
    lockedTestSha256: sha256Lf(lockedTestContent),
  };
}

async function pathExists(targetPath: string): Promise<boolean> {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

function prePushHookPath(workspacePath: string): string {
  return path.join(workspacePath, ".git", "hooks", "pre-push");
}

function approvedShaFilePath(workspacePath: string): string {
  return path.join(workspacePath, ".git", "opendesk", "approved-sha");
}

async function installPrePushHook(workspacePath: string): Promise<void> {
  const hookPath = prePushHookPath(workspacePath);
  await fs.mkdir(path.dirname(hookPath), { recursive: true });
  const script = buildPrePushHookScript().replace(/\r\n/g, "\n");
  await fs.writeFile(hookPath, script, { encoding: "utf8", mode: 0o755 });
  await fs.chmod(hookPath, 0o755);
}

async function clearApprovedShaFile(workspacePath: string): Promise<void> {
  await fs.rm(approvedShaFilePath(workspacePath), { force: true });
}

async function writeApprovedShaFile(
  workspacePath: string,
  commitSha: string,
): Promise<void> {
  const filePath = approvedShaFilePath(workspacePath);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, `${commitSha.trim()}\n`, "utf8");
}

function toPublicQuestions(
  storedQuestions: StoredWorkspaceQuestion[],
): WorkspaceQuestion[] {
  return storedQuestions.map(({ id, question, options }) => ({
    id,
    question,
    options,
  }));
}

function allSixGatesPassed(gates: VerificationGates): boolean {
  return (
    gates.lockedTestUntouched &&
    gates.diffHygienePassed &&
    gates.linterPassed &&
    gates.existingTestsPassed &&
    gates.acceptanceTestPassed &&
    gates.comprehensionPassed
  );
}

function fiveCodeGatesPassed(gates: VerificationGates): boolean {
  return (
    gates.lockedTestUntouched &&
    gates.diffHygienePassed &&
    gates.linterPassed &&
    gates.existingTestsPassed &&
    gates.acceptanceTestPassed
  );
}

async function checkLockedTestUntouched(
  workspacePath: string,
  baseCommit: string,
  lockedTestFile: string,
  expectedSha256: string,
): Promise<{ intact: boolean; diffExcerpt: string }> {
  const absPath = resolveSafeRepoFile(workspacePath, lockedTestFile);
  let diskMatches = false;
  try {
    const stat = await fs.stat(absPath);
    if (stat.isFile()) {
      const content = await fs.readFile(absPath, "utf8");
      diskMatches = sha256Lf(content) === expectedSha256;
    }
  } catch {
    diskMatches = false;
  }

  const diffRes = await command(
    "git",
    ["diff", baseCommit, "--", lockedTestFile],
    workspacePath,
  );
  const statusRes = await command(
    "git",
    ["status", "--porcelain", "--", lockedTestFile],
    workspacePath,
  );

  const gitCleanForLockedTest =
    diffRes.ok &&
    diffRes.stdout.trim().length === 0 &&
    statusRes.ok &&
    statusRes.stdout.trim().length === 0;

  return {
    intact: diskMatches && gitCleanForLockedTest,
    diffExcerpt: diffRes.stdout.trim() || statusRes.stdout.trim(),
  };
}

async function formatUntrackedFilePatch(
  workspacePath: string,
  relPath: string,
): Promise<string> {
  try {
    const absPath = resolveSafeRepoFile(workspacePath, relPath);
    const stat = await fs.stat(absPath);
    if (!stat.isFile() || stat.size > 65_536) {
      return `diff --git a/${relPath} b/${relPath}\nnew file mode 100644\nBinary or large untracked file b/${relPath}\n`;
    }
    const buf = await fs.readFile(absPath);
    if (buf.includes(0)) {
      return `diff --git a/${relPath} b/${relPath}\nnew file mode 100644\nBinary files /dev/null and b/${relPath} differ\n`;
    }
    const text = normalizeLf(buf.toString("utf8"));
    const lines = text.endsWith("\n")
      ? text.slice(0, -1).split("\n")
      : text.length === 0
        ? []
        : text.split("\n");
    const hunkHeader =
      lines.length === 0 ? "@@ -0,0 +0,0 @@" : `@@ -0,0 +1,${lines.length} @@`;
    const body = lines.map((line) => `+${line}`).join("\n");
    return [
      `diff --git a/${relPath} b/${relPath}`,
      "new file mode 100644",
      "--- /dev/null",
      `+++ b/${relPath}`,
      hunkHeader,
      ...(body ? [body] : []),
      "",
    ].join("\n");
  } catch {
    return "";
  }
}

async function computeLiveWorkspaceSnapshot(
  workspacePath: string,
  baseCommit: string,
  lockedTestFile: string,
): Promise<{
  headCommit: string;
  isDirty: boolean;
  diff: string;
  allChangedFiles: string[];
  implementationFiles: string[];
}> {
  const [headRes, statusRes, trackedDiffRes, trackedNamesRes, untrackedRes] =
    await Promise.all([
      command("git", ["rev-parse", "HEAD"], workspacePath),
      command("git", ["status", "--porcelain"], workspacePath),
      command("git", ["diff", baseCommit], workspacePath),
      command("git", ["diff", "--name-only", baseCommit], workspacePath),
      command(
        "git",
        ["ls-files", "--others", "--exclude-standard"],
        workspacePath,
      ),
    ]);

  const headCommit = headRes.ok ? headRes.stdout.trim() : "";
  const isDirty = !statusRes.ok || statusRes.stdout.trim().length > 0;

  const trackedFiles = trackedNamesRes.ok
    ? trackedNamesRes.stdout
        .split(/\r?\n/)
        .map((line) => line.trim().replace(/\\/g, "/"))
        .filter(Boolean)
    : [];

  const untrackedFiles = untrackedRes.ok
    ? untrackedRes.stdout
        .split(/\r?\n/)
        .map((line) => line.trim().replace(/\\/g, "/"))
        .filter(Boolean)
    : [];

  const seen = new Set<string>();
  const allChangedFiles: string[] = [];
  for (const file of [...trackedFiles, ...untrackedFiles]) {
    if (!seen.has(file)) {
      seen.add(file);
      allChangedFiles.push(file);
    }
  }

  const implementationFiles = allChangedFiles.filter(
    (file) => file !== lockedTestFile,
  );

  const untrackedPatches: string[] = [];
  for (const file of untrackedFiles.slice(0, 10)) {
    const patch = await formatUntrackedFilePatch(workspacePath, file);
    if (patch) {
      untrackedPatches.push(patch);
    }
  }

  const combinedDiff = [
    trackedDiffRes.ok ? trackedDiffRes.stdout.trimEnd() : "",
    ...untrackedPatches.map((patch) => patch.trimEnd()),
  ]
    .filter(Boolean)
    .join("\n");

  return {
    headCommit,
    isDirty,
    diff: combinedDiff ? `${combinedDiff}\n` : "",
    allChangedFiles,
    implementationFiles,
  };
}

function findForbiddenPaths(files: string[]): string[] {
  const offending: string[] = [];
  for (const rawFile of files) {
    const normalized = rawFile.replace(/\\/g, "/");
    const segments = normalized.split("/").filter(Boolean);
    const base = segments[segments.length - 1] ?? "";
    const lowerBase = base.toLowerCase();
    const ext = path.posix.extname(lowerBase);

    const isEnvSecret =
      lowerBase === ".env" ||
      (lowerBase.startsWith(".env.") &&
        lowerBase !== ".env.example" &&
        lowerBase !== ".env.sample" &&
        lowerBase !== ".env.template");

    const hasForbiddenSegment = segments.some(
      (seg) =>
        seg === "node_modules" ||
        seg === ".git" ||
        seg === ".next" ||
        seg === "dist" ||
        seg === "coverage",
    );

    const isOsOrKeyArtifact =
      lowerBase === ".ds_store" ||
      lowerBase === "thumbs.db" ||
      lowerBase === "id_rsa" ||
      lowerBase === "id_ed25519" ||
      FORBIDDEN_BINARY_EXTENSIONS.has(ext);

    if (isEnvSecret || hasForbiddenSegment || isOsOrKeyArtifact) {
      offending.push(normalized);
    }
  }
  return offending;
}

function extractDiagnosticExcerpt(output: string): string | undefined {
  const cleaned = normalizeLf(output).trim();
  if (!cleaned) return undefined;
  const lines = cleaned.split("\n");
  const signalIndex = lines.findIndex((line) =>
    /AssertionError|Expected|Received|FAIL|Error:|error\s+TS\d+|✕|×|\berror\b/i.test(
      line,
    ),
  );
  if (signalIndex !== -1) {
    const start = Math.max(0, signalIndex - 1);
    return lines
      .slice(start, start + 10)
      .join("\n")
      .slice(0, 600);
  }
  return lines.slice(-10).join("\n").slice(0, 600);
}

function buildCiFailureMentorHints(
  results: {
    lint: { ok: boolean; output: string };
    tests: { ok: boolean; output: string };
    acceptance: { ok: boolean; output: string };
  },
  changedFiles: string[],
  lockedTestFile: string,
  ciRunnerError?: string,
): WorkspaceMentorHint[] {
  if (ciRunnerError) {
    return [
      {
        id: "hint-ci-runner",
        gate: "acceptanceTestPassed",
        title: "Isolated Sandbox CI Runner Unavailable",
        hint: "OpenDesk runs repository linters and test suites inside an isolated Docker container so untrusted scripts cannot touch your host. Make sure Docker Desktop (or the Docker daemon) is running, then click \"Verify My Changes\" again.",
        excerpt: extractDiagnosticExcerpt(ciRunnerError),
      },
    ];
  }

  const targetFilesLabel =
    changedFiles.length > 0 ? changedFiles.join(", ") : "your modified files";
  const hints: WorkspaceMentorHint[] = [];

  if (!results.lint.ok) {
    hints.push({
      id: "hint-lint",
      gate: "linterPassed",
      title: "Fix Formatter & Linter Findings Before Review",
      hint: `Maintainers reject PRs with style or static-analysis warnings even when behavior works. Check ${targetFilesLabel} around the line reported below—look for unused imports, type mismatches, or formatting rules—save in your IDE, and re-verify.`,
      excerpt: extractDiagnosticExcerpt(results.lint.output),
    });
  }

  if (!results.tests.ok) {
    hints.push({
      id: "hint-existing-tests",
      gate: "existingTestsPassed",
      title: "Existing Test Suite Regression Detected",
      hint: `Your change in ${targetFilesLabel} altered behavior expected by an existing test. Inspect the failing assertion below to verify edge cases (default arguments, empty inputs, or shared callers) so existing contracts keep passing alongside your fix.`,
      excerpt: extractDiagnosticExcerpt(results.tests.output),
    });
  }

  if (!results.acceptance.ok) {
    hints.push({
      id: "hint-acceptance",
      gate: "acceptanceTestPassed",
      title: "Locked Red QA Test Is Still Failing",
      hint: `Read ${lockedTestFile} carefully (without editing it) and compare its expected output against what ${targetFilesLabel} currently returns or throws. Use the failure trace below to pinpoint the remaining gap in your implementation.`,
      excerpt: extractDiagnosticExcerpt(results.acceptance.output),
    });
  }

  return hints;
}

function buildUnpreparedWorkspaceState(
  session: MissionWorkbenchSession,
): WorkspaceState {
  const { workspacePath, displayPath } = resolveWorkspaceLocation(
    session.repoFullName,
    session.issueNumber,
  );
  const { lockedTestFile } = resolveLockedTestSpec(session);

  return {
    prepared: false,
    path: workspacePath,
    displayPath,
    branch: `opendesk/issue-${session.issueNumber}`,
    lockedTestFile,
    hookInstalled: false,
    hookBlockMessage: HOOK_BLOCK_MESSAGE,
    diff: "",
    changedFiles: [],
    gates: emptyGates(),
    checks: defaultPendingChecks(),
    mentorHints: [],
    questions: [],
    approved: false,
    pushed: false,
  };
}

function requireSession(sessionId: string): MissionWorkbenchSession {
  const trimmed = sessionId.trim();
  if (!trimmed) {
    throw new WorkspaceGateError("Workbench session id is required.", 400);
  }
  const session = getWorkbenchSession(trimmed);
  if (!session) {
    throw new WorkspaceGateError(
      `Workbench session "${trimmed}" not found.`,
      404,
    );
  }
  return session;
}

async function buildLiveStateFromRecord(
  session: MissionWorkbenchSession,
  record: StoredWorkspaceGateRecord,
): Promise<WorkspaceState> {
  const gitDirExists = await pathExists(
    path.join(record.workspacePath, ".git"),
  );
  if (!record.prepared || !record.baseCommit || !gitDirExists) {
    return buildUnpreparedWorkspaceState(session);
  }

  const hookInstalled = await pathExists(prePushHookPath(record.workspacePath));
  const [snapshot, lockedStatus] = await Promise.all([
    computeLiveWorkspaceSnapshot(
      record.workspacePath,
      record.baseCommit,
      record.lockedTestFile,
    ),
    checkLockedTestUntouched(
      record.workspacePath,
      record.baseCommit,
      record.lockedTestFile,
      record.lockedTestSha256,
    ),
  ]);

  let currentRecord = record;

  const approvalStillValid =
    Boolean(currentRecord.approvedCommit) &&
    snapshot.headCommit.length > 0 &&
    snapshot.headCommit === currentRecord.approvedCommit &&
    !snapshot.isDirty &&
    lockedStatus.intact &&
    allSixGatesPassed(currentRecord.gates);

  const verifiedStillValid =
    Boolean(currentRecord.verifiedCommit) &&
    snapshot.headCommit.length > 0 &&
    snapshot.headCommit === currentRecord.verifiedCommit &&
    !snapshot.isDirty &&
    lockedStatus.intact &&
    fiveCodeGatesPassed(currentRecord.gates);

  if (!approvalStillValid) {
    await clearApprovedShaFile(currentRecord.workspacePath);
    if (
      currentRecord.approvedCommit ||
      currentRecord.gates.comprehensionPassed ||
      (!lockedStatus.intact && currentRecord.gates.lockedTestUntouched)
    ) {
      currentRecord = saveWorkspaceGateRecord({
        ...currentRecord,
        approvedCommit: undefined,
        verifiedCommit: verifiedStillValid
          ? currentRecord.verifiedCommit
          : undefined,
        gates: {
          ...currentRecord.gates,
          comprehensionPassed: false,
          ...(lockedStatus.intact ? {} : { lockedTestUntouched: false }),
        },
        storedQuestions: verifiedStillValid
          ? currentRecord.storedQuestions
          : [],
        pushed: false,
        updatedAt: new Date().toISOString(),
      });
    }
  }

  const liveQuestions = verifiedStillValid
    ? toPublicQuestions(currentRecord.storedQuestions)
    : [];

  return {
    prepared: true,
    path: currentRecord.workspacePath,
    displayPath: currentRecord.displayPath,
    branch: currentRecord.branch,
    lockedTestFile: currentRecord.lockedTestFile,
    hookInstalled,
    hookBlockMessage: HOOK_BLOCK_MESSAGE,
    diff: snapshot.diff,
    changedFiles: snapshot.implementationFiles,
    headCommit: snapshot.headCommit || undefined,
    approvedCommit: approvalStillValid
      ? currentRecord.approvedCommit
      : undefined,
    gates: currentRecord.gates,
    checks: currentRecord.checks,
    mentorHints: currentRecord.mentorHints,
    questions: liveQuestions,
    reviewFeedback: currentRecord.reviewFeedback,
    approved: approvalStillValid,
    pushed: approvalStillValid && currentRecord.pushed,
    compareUrl:
      approvalStillValid && currentRecord.pushed
        ? currentRecord.compareUrl
        : undefined,
  };
}

export async function getWorkspaceState(
  sessionId: string,
): Promise<WorkspaceState> {
  const session = requireSession(sessionId);
  const record = getWorkspaceGateRecord(session.id);
  if (!record || !record.prepared) {
    return buildUnpreparedWorkspaceState(session);
  }
  return buildLiveStateFromRecord(session, record);
}

async function handlePrepareAction(
  session: MissionWorkbenchSession,
): Promise<WorkspaceState> {
  const existing = getWorkspaceGateRecord(session.id);
  const { workspacePath, displayPath } = resolveWorkspaceLocation(
    session.repoFullName,
    session.issueNumber,
  );
  const branch = `opendesk/issue-${session.issueNumber}`;
  const { lockedTestFile, lockedTestContent, lockedTestSha256 } =
    resolveLockedTestSpec(session);

  if (
    existing?.prepared &&
    existing.baseCommit &&
    existing.workspacePath === workspacePath &&
    (await pathExists(path.join(workspacePath, ".git")))
  ) {
    const hasBase = await command(
      "git",
      ["cat-file", "-e", `${existing.baseCommit}^{commit}`],
      workspacePath,
    );
    if (hasBase.ok) {
      await installPrePushHook(workspacePath);
      return buildLiveStateFromRecord(session, existing);
    }
  }

  await fs.mkdir(path.dirname(workspacePath), { recursive: true });
  if (await pathExists(workspacePath)) {
    await fs.rm(workspacePath, { recursive: true, force: true });
  }

  const cloneRes = await command(
    "git",
    ["clone", session.repoUrl, workspacePath],
    undefined,
    { timeout: 180_000 },
  );
  if (!cloneRes.ok) {
    throw new WorkspaceGateError(
      `Failed to clone repository "${session.repoUrl}": ${(cloneRes.stderr || cloneRes.stdout).trim() || "git clone failed"}`,
      500,
    );
  }

  await command("git", ["config", "core.autocrlf", "false"], workspacePath);
  await command("git", ["config", "commit.gpgsign", "false"], workspacePath);

  const emailRes = await command("git", ["config", "user.email"], workspacePath);
  if (!emailRes.ok || !emailRes.stdout.trim()) {
    await command(
      "git",
      ["config", "user.email", "contributor@opendesk.local"],
      workspacePath,
    );
  }
  const nameRes = await command("git", ["config", "user.name"], workspacePath);
  if (!nameRes.ok || !nameRes.stdout.trim()) {
    await command(
      "git",
      ["config", "user.name", "OpenDesk Contributor"],
      workspacePath,
    );
  }

  const checkoutRes = await command(
    "git",
    ["checkout", "-B", branch],
    workspacePath,
  );
  if (!checkoutRes.ok) {
    throw new WorkspaceGateError(
      `Failed to create branch "${branch}": ${(checkoutRes.stderr || checkoutRes.stdout).trim()}`,
      500,
    );
  }

  const lockedAbsPath = resolveSafeRepoFile(workspacePath, lockedTestFile);
  await fs.mkdir(path.dirname(lockedAbsPath), { recursive: true });
  await fs.writeFile(lockedAbsPath, lockedTestContent, "utf8");

  const addLockedRes = await command(
    "git",
    ["add", "-f", "--", lockedTestFile],
    workspacePath,
  );
  if (!addLockedRes.ok) {
    throw new WorkspaceGateError(
      `Failed to stage locked QA test "${lockedTestFile}": ${(addLockedRes.stderr || addLockedRes.stdout).trim()}`,
      500,
    );
  }

  const commitRes = await command(
    "git",
    [
      "commit",
      "--allow-empty",
      "-m",
      `test(opendesk): install locked red QA test for #${session.issueNumber}`,
    ],
    workspacePath,
  );
  if (!commitRes.ok) {
    throw new WorkspaceGateError(
      `Failed to create baseline locked QA commit: ${(commitRes.stderr || commitRes.stdout).trim()}`,
      500,
    );
  }

  const headRes = await command("git", ["rev-parse", "HEAD"], workspacePath);
  if (!headRes.ok || !headRes.stdout.trim()) {
    throw new WorkspaceGateError(
      "Failed to resolve baseline commit SHA after preparing workspace.",
      500,
    );
  }
  const baseCommit = headRes.stdout.trim();

  await installPrePushHook(workspacePath);
  await clearApprovedShaFile(workspacePath);

  const saved = saveWorkspaceGateRecord({
    sessionId: session.id,
    prepared: true,
    workspacePath,
    displayPath,
    branch,
    lockedTestFile,
    lockedTestContent,
    lockedTestSha256,
    baseCommit,
    verifiedCommit: undefined,
    approvedCommit: undefined,
    diff: "",
    changedFiles: [],
    gates: emptyGates(),
    checks: defaultPendingChecks(),
    mentorHints: [],
    storedQuestions: [],
    reviewFeedback: undefined,
    pushed: false,
    compareUrl: undefined,
    updatedAt: new Date().toISOString(),
  });

  return buildLiveStateFromRecord(session, saved);
}

async function handleVerifyAction(
  session: MissionWorkbenchSession,
): Promise<WorkspaceState> {
  const record = getWorkspaceGateRecord(session.id);
  if (
    !record ||
    !record.prepared ||
    !record.baseCommit ||
    !(await pathExists(path.join(record.workspacePath, ".git")))
  ) {
    throw new WorkspaceGateError(
      "Workspace is not prepared yet. Click Prepare Local Workspace first.",
      409,
    );
  }

  const { workspacePath, baseCommit, lockedTestFile, lockedTestSha256 } =
    record;

  await installPrePushHook(workspacePath);
  await clearApprovedShaFile(workspacePath);

  // Gate 1: Locked Red QA Test Untouched
  const lockedStatus = await checkLockedTestUntouched(
    workspacePath,
    baseCommit,
    lockedTestFile,
    lockedTestSha256,
  );

  if (!lockedStatus.intact) {
    const liveSnapshot = await computeLiveWorkspaceSnapshot(
      workspacePath,
      baseCommit,
      lockedTestFile,
    );
    const checks: WorkspaceCheck[] = [
      {
        id: "locked-test",
        label: "Locked Red QA Test Untouched",
        status: "failed",
        output: `Detected modifications to ${lockedTestFile}. Restore the original test before verification.`,
      },
      ...defaultPendingChecks().slice(1),
    ];
    const mentorHints: WorkspaceMentorHint[] = [
      {
        id: "hint-locked-test",
        gate: "lockedTestUntouched",
        title: "Restore the Locked Red QA Test",
        hint: `In TDD open source contributions, ${lockedTestFile} is your immutable acceptance contract. Fix the implementation files rather than editing or deleting the test. Restore the original test with: git checkout ${baseCommit} -- ${lockedTestFile}`,
        excerpt: lockedStatus.diffExcerpt.slice(0, 600) || undefined,
      },
    ];
    const saved = saveWorkspaceGateRecord({
      ...record,
      verifiedCommit: undefined,
      approvedCommit: undefined,
      diff: liveSnapshot.diff,
      changedFiles: liveSnapshot.implementationFiles,
      gates: emptyGates(),
      checks,
      mentorHints,
      storedQuestions: [],
      reviewFeedback: undefined,
      pushed: false,
      compareUrl: undefined,
      updatedAt: new Date().toISOString(),
    });
    return buildLiveStateFromRecord(session, saved);
  }

  // Gate 2: Inspect live edits & Diff Scope Hygiene BEFORE auto-committing
  const preCommitSnapshot = await computeLiveWorkspaceSnapshot(
    workspacePath,
    baseCommit,
    lockedTestFile,
  );

  if (preCommitSnapshot.implementationFiles.length === 0) {
    const gates: VerificationGates = {
      ...emptyGates(),
      lockedTestUntouched: true,
    };
    const checks: WorkspaceCheck[] = [
      {
        id: "locked-test",
        label: "Locked Red QA Test Untouched",
        status: "passed",
        output: `Verified ${lockedTestFile} matches baseline SHA-256.`,
      },
      {
        id: "diff-hygiene",
        label: "Diff Scope Hygiene",
        status: "failed",
        output:
          "No implementation edits detected outside the locked Red QA test.",
      },
      ...defaultPendingChecks().slice(2),
    ];
    const mentorHints: WorkspaceMentorHint[] = [
      {
        id: "hint-no-edits",
        gate: "diffHygienePassed",
        title: "No Implementation Edits Detected Yet",
        hint: `Open ${record.displayPath} in your IDE, edit and save the implementation file(s) for #${session.issueNumber} (leaving ${lockedTestFile} untouched), then click "Verify My Changes". You do not need to run git add or git commit manually.`,
      },
    ];
    const saved = saveWorkspaceGateRecord({
      ...record,
      verifiedCommit: undefined,
      approvedCommit: undefined,
      diff: "",
      changedFiles: [],
      gates,
      checks,
      mentorHints,
      storedQuestions: [],
      reviewFeedback: undefined,
      pushed: false,
      compareUrl: undefined,
      updatedAt: new Date().toISOString(),
    });
    return buildLiveStateFromRecord(session, saved);
  }

  const forbiddenPaths = findForbiddenPaths(
    preCommitSnapshot.implementationFiles,
  );
  const tooManyFiles =
    preCommitSnapshot.implementationFiles.length >
    MAX_CHANGED_IMPLEMENTATION_FILES;

  if (forbiddenPaths.length > 0 || tooManyFiles) {
    const hygieneReason =
      forbiddenPaths.length > 0
        ? `Forbidden or out-of-scope workspace artifacts detected: ${forbiddenPaths.join(", ")}`
        : `Diff touches ${preCommitSnapshot.implementationFiles.length} files (maximum ${MAX_CHANGED_IMPLEMENTATION_FILES} focused files per mission).`;

    const gates: VerificationGates = {
      ...emptyGates(),
      lockedTestUntouched: true,
    };
    const checks: WorkspaceCheck[] = [
      {
        id: "locked-test",
        label: "Locked Red QA Test Untouched",
        status: "passed",
        output: `Verified ${lockedTestFile} matches baseline SHA-256.`,
      },
      {
        id: "diff-hygiene",
        label: "Diff Scope Hygiene",
        status: "failed",
        output: hygieneReason,
      },
      ...defaultPendingChecks().slice(2),
    ];
    const mentorHints: WorkspaceMentorHint[] = [
      {
        id: "hint-diff-hygiene",
        gate: "diffHygienePassed",
        title: "Clean Up Out-of-Scope Workspace Files",
        hint:
          forbiddenPaths.length > 0
            ? `Maintainers expect a surgical diff without secrets, environment files, build directories, or binary artifacts. Remove or untrack ${forbiddenPaths.join(", ")} before clicking "Verify My Changes" again.`
            : `Keep your pull request tightly scoped to #${session.issueNumber}. Revert unrelated file edits so maintainers can review your change quickly.`,
      },
    ];
    const saved = saveWorkspaceGateRecord({
      ...record,
      verifiedCommit: undefined,
      approvedCommit: undefined,
      diff: preCommitSnapshot.diff,
      changedFiles: preCommitSnapshot.implementationFiles,
      gates,
      checks,
      mentorHints,
      storedQuestions: [],
      reviewFeedback: undefined,
      pushed: false,
      compareUrl: undefined,
      updatedAt: new Date().toISOString(),
    });
    return buildLiveStateFromRecord(session, saved);
  }

  // Stage and commit saved IDE changes automatically if working tree is dirty
  const statusBeforeCommit = await command(
    "git",
    ["status", "--porcelain"],
    workspacePath,
  );
  if (statusBeforeCommit.ok && statusBeforeCommit.stdout.trim().length > 0) {
    const addRes = await command("git", ["add", "-A"], workspacePath);
    if (!addRes.ok) {
      throw new WorkspaceGateError(
        `Failed to stage workspace changes: ${(addRes.stderr || addRes.stdout).trim()}`,
        409,
      );
    }
    const hasCachedDiff = await command(
      "git",
      ["diff", "--cached", "--quiet"],
      workspacePath,
    );
    if (!hasCachedDiff.ok) {
      const commitRes = await command(
        "git",
        ["commit", "-m", `fix: verify changes for #${session.issueNumber}`],
        workspacePath,
      );
      if (!commitRes.ok) {
        throw new WorkspaceGateError(
          `Failed to commit workspace changes for verification: ${(commitRes.stderr || commitRes.stdout).trim()}`,
          409,
        );
      }
    }
  }

  const [headRes, diffRes, namesRes] = await Promise.all([
    command("git", ["rev-parse", "HEAD"], workspacePath),
    command("git", ["diff", baseCommit, "HEAD"], workspacePath),
    command("git", ["diff", "--name-only", baseCommit, "HEAD"], workspacePath),
  ]);

  if (!headRes.ok || !headRes.stdout.trim()) {
    throw new WorkspaceGateError(
      "Could not resolve HEAD commit for CI verification.",
      500,
    );
  }

  const headCommit = headRes.stdout.trim();
  const diff = diffRes.ok ? diffRes.stdout : "";
  const changedFiles = namesRes.ok
    ? namesRes.stdout
        .split(/\r?\n/)
        .map((line) => line.trim().replace(/\\/g, "/"))
        .filter((file) => file.length > 0 && file !== lockedTestFile)
    : preCommitSnapshot.implementationFiles;

  // Gates 3, 4, 5: Run real isolated CI checks
  let ciResults: {
    lint: { ok: boolean; output: string };
    tests: { ok: boolean; output: string };
    acceptance: { ok: boolean; output: string };
  };
  let ciRunnerError: string | undefined;

  try {
    ciResults = await runWorkspaceCI(
      workspacePath,
      headCommit,
      lockedTestFile,
      "green",
    );
  } catch (error) {
    ciRunnerError = error instanceof Error ? error.message : String(error);
    ciResults = {
      lint: { ok: false, output: ciRunnerError },
      tests: { ok: false, output: ciRunnerError },
      acceptance: { ok: false, output: ciRunnerError },
    };
  }

  const checks: WorkspaceCheck[] = [
    {
      id: "locked-test",
      label: "Locked Red QA Test Untouched",
      status: "passed",
      output: `Verified ${lockedTestFile} matches baseline SHA-256.`,
    },
    {
      id: "diff-hygiene",
      label: "Diff Scope Hygiene",
      status: "passed",
      output: `Focused diff (${changedFiles.length} file${changedFiles.length === 1 ? "" : "s"}): ${changedFiles.join(", ")}`,
    },
    {
      id: "lint",
      label: "Formatter & Linter",
      status: ciResults.lint.ok ? "passed" : "failed",
      output: ciResults.lint.output.trim(),
    },
    {
      id: "tests",
      label: "Existing Test Suite",
      status: ciResults.tests.ok ? "passed" : "failed",
      output: ciResults.tests.output.trim(),
    },
    {
      id: "acceptance",
      label: "Locked Acceptance Test",
      status: ciResults.acceptance.ok ? "passed" : "failed",
      output: ciResults.acceptance.output.trim(),
    },
  ];

  const gates: VerificationGates = {
    lockedTestUntouched: true,
    diffHygienePassed: true,
    linterPassed: ciResults.lint.ok,
    existingTestsPassed: ciResults.tests.ok,
    acceptanceTestPassed: ciResults.acceptance.ok,
    comprehensionPassed: false,
  };

  const allCodeCiPassed = fiveCodeGatesPassed(gates);
  const shortSha = headCommit.slice(0, 7);

  const mentorHints = allCodeCiPassed
    ? []
    : buildCiFailureMentorHints(
        ciResults,
        changedFiles,
        lockedTestFile,
        ciRunnerError,
      );

  const storedQuestions: StoredWorkspaceQuestion[] = allCodeCiPassed
    ? [
        {
          id: "q1",
          correctIndex: 0,
          question: `Which implementation change in your diff directly addresses #${session.issueNumber} ("${session.issueTitle}")?`,
          options: [
            `Updated ${changedFiles.join(", ")} while keeping ${lockedTestFile} untouched`,
            `Modified assertions inside ${lockedTestFile} so the test runner exits 0`,
            "Bypassed local checks with git push --no-verify",
          ],
        },
        {
          id: "q2",
          correctIndex: 1,
          question: `Why is commit ${shortSha} on ${record.branch} now ready for maintainer review?`,
          options: [
            "Only formatting was checked; test suites will run after merging to main",
            `${lockedTestFile} remained untouched and lint, existing tests, and the locked acceptance test all passed on ${shortSha}`,
            "The pre-push hook was deleted from .git/hooks/pre-push",
          ],
        },
      ]
    : [];

  const saved = saveWorkspaceGateRecord({
    ...record,
    verifiedCommit: allCodeCiPassed ? headCommit : undefined,
    approvedCommit: undefined,
    diff,
    changedFiles,
    gates,
    checks,
    mentorHints,
    storedQuestions,
    reviewFeedback: undefined,
    pushed: false,
    compareUrl: undefined,
    updatedAt: new Date().toISOString(),
  });

  return buildLiveStateFromRecord(session, saved);
}

async function handleReviewAction(
  session: MissionWorkbenchSession,
  answers: [number, number],
): Promise<WorkspaceState> {
  const record = getWorkspaceGateRecord(session.id);
  if (
    !record ||
    !record.prepared ||
    !record.baseCommit ||
    !record.verifiedCommit ||
    !fiveCodeGatesPassed(record.gates) ||
    record.storedQuestions.length !== 2
  ) {
    throw new WorkspaceGateError(
      "Run Verify My Changes and pass all CI checks before answering code-review questions.",
      409,
    );
  }

  const [snapshot, lockedStatus] = await Promise.all([
    computeLiveWorkspaceSnapshot(
      record.workspacePath,
      record.baseCommit,
      record.lockedTestFile,
    ),
    checkLockedTestUntouched(
      record.workspacePath,
      record.baseCommit,
      record.lockedTestFile,
      record.lockedTestSha256,
    ),
  ]);

  if (
    snapshot.headCommit !== record.verifiedCommit ||
    snapshot.isDirty ||
    !lockedStatus.intact
  ) {
    await clearApprovedShaFile(record.workspacePath);
    saveWorkspaceGateRecord({
      ...record,
      verifiedCommit: undefined,
      approvedCommit: undefined,
      gates: {
        ...record.gates,
        comprehensionPassed: false,
        ...(lockedStatus.intact ? {} : { lockedTestUntouched: false }),
      },
      storedQuestions: [],
      pushed: false,
      updatedAt: new Date().toISOString(),
    });
    throw new WorkspaceGateError(
      "Workspace files changed after verification. Click Verify My Changes again.",
      409,
    );
  }

  for (let index = 0; index < 2; index += 1) {
    const answer = answers[index];
    const question = record.storedQuestions[index];
    if (answer < 0 || answer >= question.options.length) {
      throw new WorkspaceGateError(
        `Answer index ${answer} is out of range for review question ${index + 1}.`,
        400,
      );
    }
  }

  const bothCorrect =
    answers[0] === record.storedQuestions[0].correctIndex &&
    answers[1] === record.storedQuestions[1].correctIndex;

  if (!bothCorrect) {
    await clearApprovedShaFile(record.workspacePath);
    const saved = saveWorkspaceGateRecord({
      ...record,
      approvedCommit: undefined,
      gates: {
        ...record.gates,
        comprehensionPassed: false,
      },
      reviewFeedback:
        "Not quite — review your git diff and verification checks, then try the 2 review questions again.",
      mentorHints: [
        {
          id: "hint-comprehension",
          gate: "comprehensionPassed",
          title: "Re-check Your Diff Before Pushing",
          hint: `Review which files changed in your unified diff (${record.changedFiles.join(", ")}) and verify how commit ${record.verifiedCommit.slice(0, 7)} passed lint, existing tests, and ${record.lockedTestFile}.`,
        },
      ],
      pushed: false,
      updatedAt: new Date().toISOString(),
    });
    return buildLiveStateFromRecord(session, saved);
  }

  await installPrePushHook(record.workspacePath);
  await writeApprovedShaFile(record.workspacePath, record.verifiedCommit);

  const saved = saveWorkspaceGateRecord({
    ...record,
    approvedCommit: record.verifiedCommit,
    gates: {
      ...record.gates,
      comprehensionPassed: true,
    },
    mentorHints: [],
    reviewFeedback:
      "All 6 verification gates passed. Push to GitHub is unlocked for this exact revision.",
    updatedAt: new Date().toISOString(),
  });

  return buildLiveStateFromRecord(session, saved);
}

async function handlePushAction(
  session: MissionWorkbenchSession,
): Promise<WorkspaceState> {
  const record = getWorkspaceGateRecord(session.id);
  if (
    !record ||
    !record.prepared ||
    !record.baseCommit ||
    !record.approvedCommit ||
    !allSixGatesPassed(record.gates)
  ) {
    throw new WorkspaceGateError(
      "Complete all 6 verification gates (including the 2 code-review questions) before pushing to GitHub.",
      409,
    );
  }

  const [snapshot, lockedStatus] = await Promise.all([
    computeLiveWorkspaceSnapshot(
      record.workspacePath,
      record.baseCommit,
      record.lockedTestFile,
    ),
    checkLockedTestUntouched(
      record.workspacePath,
      record.baseCommit,
      record.lockedTestFile,
      record.lockedTestSha256,
    ),
  ]);

  if (
    snapshot.headCommit !== record.approvedCommit ||
    snapshot.isDirty ||
    !lockedStatus.intact
  ) {
    await clearApprovedShaFile(record.workspacePath);
    saveWorkspaceGateRecord({
      ...record,
      verifiedCommit: undefined,
      approvedCommit: undefined,
      gates: {
        ...record.gates,
        comprehensionPassed: false,
        ...(lockedStatus.intact ? {} : { lockedTestUntouched: false }),
      },
      storedQuestions: [],
      pushed: false,
      updatedAt: new Date().toISOString(),
    });
    throw new WorkspaceGateError(
      "Workspace changed after verification approval. Re-verify your changes before pushing.",
      409,
    );
  }

  await installPrePushHook(record.workspacePath);
  await writeApprovedShaFile(record.workspacePath, record.approvedCommit);

  const pushRes = await command(
    "git",
    ["push", "origin", `HEAD:refs/heads/${record.branch}`],
    record.workspacePath,
    { timeout: 120_000 },
  );

  if (!pushRes.ok) {
    throw new WorkspaceGateError(
      `Git push failed: ${(pushRes.stderr || pushRes.stdout).trim() || "git push exited non-zero"}`,
      409,
    );
  }

  const cleanRepoUrl = session.repoUrl
    .replace(/\/+$/, "")
    .replace(/\.git$/, "");
  const compareUrl = `${cleanRepoUrl}/compare/${encodeURIComponent(record.branch)}?expand=1`;

  markMissionCompleted(
    session.deskId,
    session.issueNumber,
    session.issueTitle,
    session.repoFullName,
    session.roleTitle,
  );

  const saved = saveWorkspaceGateRecord({
    ...record,
    pushed: true,
    compareUrl,
    updatedAt: new Date().toISOString(),
  });

  return buildLiveStateFromRecord(session, saved);
}

export async function runWorkspaceAction(
  sessionId: string,
  rawAction: WorkspaceAction,
): Promise<WorkspaceState> {
  const session = requireSession(sessionId);
  const parsed = WorkspaceActionSchema.safeParse(rawAction);
  if (!parsed.success) {
    throw new WorkspaceGateError(
      parsed.error.issues[0]?.message ?? "Invalid workspace action payload.",
      400,
    );
  }

  const action = parsed.data;
  switch (action.action) {
    case "prepare":
      return handlePrepareAction(session);
    case "verify":
      return handleVerifyAction(session);
    case "review":
      return handleReviewAction(session, action.answers);
    case "push":
      return handlePushAction(session);
  }
}
