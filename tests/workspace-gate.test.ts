import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/missions/workbench/[id]/workspace/route";
import { WorkspaceGateError, getWorkspaceState, runWorkspaceAction } from "@/mission/runtime/workspace";
import { runWorkspaceCI } from "@/mission/runtime/workspace-ci";
import { startOrGetWorkbenchSession } from "@/mission/service/workbench-service";
import { HOOK_BLOCK_MESSAGE, type WorkspaceState } from "@/mission/types/workspace";

vi.mock("@/mission/runtime/workspace-ci", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/mission/runtime/workspace-ci")>();
  return {
    ...actual,
    runWorkspaceCI: vi.fn(),
  };
});

const EXPECTED_HOOK_BLOCK_MESSAGE =
  "✗ Blocked by OpenDesk: Complete verification at localhost:3000 before pushing to GitHub.";
const repoFullName = "gate-fixture/lessons";
const repoUrl = `https://github.com/${repoFullName}`;
const lockedTestFile = "tests/count.test.ts";
const acceptanceTest =
  [
    "import { expect, test } from 'vitest';",
    "import { count } from '../count';",
    "test('returns zero for an empty list', () => expect(count([])).toBe(0));",
  ].join("\n") + "\n";

function getDataDir(): string {
  const dir = process.env.OPENDESK_DATA_DIR;
  if (!dir) {
    throw new Error("OPENDESK_DATA_DIR must be configured by tests/setup.ts");
  }
  return dir;
}

function git(cwd: string, ...args: string[]) {
  return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

function hasRemoteBranch(bareRepoPath: string, branch: string): boolean {
  const check = spawnSync("git", ["rev-parse", "--verify", `refs/heads/${branch}`], {
    cwd: bareRepoPath,
    encoding: "utf8",
  });
  return check.status === 0;
}

function makeFixture(issueNumber: number) {
  const dataDir = getDataDir();
  const root = mkdtempSync(path.join(dataDir, "fixture-"));
  const seed = path.join(root, "seed");
  const bare = path.join(root, "remote.git");
  const config = path.join(root, "gitconfig");
  vi.stubEnv("GIT_CONFIG_GLOBAL", config);
  vi.stubEnv("GIT_CONFIG_NOSYSTEM", "1");
  vi.stubEnv("GIT_TERMINAL_PROMPT", "0");
  vi.stubEnv("GIT_ALLOW_PROTOCOL", "file");
  git(root, "config", "--global", "user.name", "Test Student");
  git(root, "config", "--global", "user.email", "student@example.test");
  git(root, "config", "--global", "core.autocrlf", "false");
  git(root, "init", "-b", "main", seed);
  writeFileSync(path.join(seed, "count.ts"), "export const count = () => -1;\n");
  writeFileSync(
    path.join(seed, "package.json"),
    JSON.stringify({
      name: "lessons",
      version: "1.0.0",
      scripts: { lint: "eslint .", test: "vitest run" },
    }),
  );
  writeFileSync(
    path.join(seed, "package-lock.json"),
    JSON.stringify({ name: "lessons", lockfileVersion: 3 }),
  );
  git(seed, "add", ".");
  git(seed, "commit", "-m", "Base project");
  git(root, "clone", "--bare", seed, bare);
  git(root, "config", "--global", "--add", `url.${pathToFileURL(bare).href}.insteadOf`, repoUrl);
  git(root, "config", "--global", "--add", `url.${pathToFileURL(bare).href}.insteadOf`, `${repoUrl}.git`);

  const qa = path.join(dataDir, "qa", repoFullName);
  mkdirSync(qa, { recursive: true });
  writeFileSync(
    path.join(qa, `${issueNumber}.json`),
    JSON.stringify({ file: lockedTestFile, content: acceptanceTest }),
  );
  const session = startOrGetWorkbenchSession({
    deskId: "desk-lessons",
    repoFullName,
    repoUrl,
    roleTitle: "Developer",
    issueNumber,
    issueTitle: "Count empty lists",
    issueUrl: `${repoUrl}/issues/${issueNumber}`,
    blastRadiusFiles: ["count.ts", lockedTestFile],
    suggestedTestCommand: "npm test",
  });
  return { bare, session };
}

const passing = {
  lint: { ok: true, output: "lint passed" },
  tests: { ok: true, output: "tests passed" },
  acceptance: { ok: true, output: "acceptance passed" },
};

function tryPush(folder: string, branch: string) {
  return spawnSync("git", ["push", "origin", `HEAD:refs/heads/${branch}`], {
    cwd: folder,
    encoding: "utf8",
  });
}

function makeRouteRequest(sessionId: string, body?: unknown): NextRequest {
  const url = `http://localhost:3000/api/missions/workbench/${sessionId}/workspace`;
  if (body === undefined) {
    return new NextRequest(url, { method: "GET" });
  }
  return new NextRequest(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("OpenDesk Workspace Gate", { timeout: 30_000 }, () => {
  beforeEach(() => {
    vi.mocked(runWorkspaceCI).mockReset();
  });

  it("provisions an isolated workspace with the locked Red QA test and blocks direct git push via .git/hooks/pre-push", async () => {
    const { bare, session } = makeFixture(101);

    expect(HOOK_BLOCK_MESSAGE).toBe(EXPECTED_HOOK_BLOCK_MESSAGE);

    const beforePrepare = await getWorkspaceState(session.id);
    expect(beforePrepare.prepared).toBe(false);
    expect(beforePrepare.approved).toBe(false);
    expect(beforePrepare.pushed).toBe(false);
    expect(beforePrepare.hookBlockMessage).toBe(EXPECTED_HOOK_BLOCK_MESSAGE);
    expect(beforePrepare.displayPath).toBe("~/opendesk-workspaces/lessons-issue-101");
    expect(beforePrepare.branch).toBe("opendesk/issue-101");

    const workspace = await runWorkspaceAction(session.id, { action: "prepare" });
    expect(workspace.prepared).toBe(true);
    expect(workspace.approved).toBe(false);
    expect(workspace.pushed).toBe(false);
    expect(workspace.hookInstalled).toBe(true);
    expect(workspace.hookBlockMessage).toBe(EXPECTED_HOOK_BLOCK_MESSAGE);
    expect(workspace.displayPath).toBe("~/opendesk-workspaces/lessons-issue-101");
    expect(workspace.branch).toBe("opendesk/issue-101");
    expect(workspace.lockedTestFile).toBe(lockedTestFile);

    expect(git(workspace.path, "rev-parse", "--abbrev-ref", "HEAD")).toBe("opendesk/issue-101");
    expect(readFileSync(path.join(workspace.path, lockedTestFile), "utf8")).toBe(acceptanceTest);

    const hookPath = path.join(workspace.path, ".git", "hooks", "pre-push");
    expect(existsSync(hookPath)).toBe(true);
    expect(readFileSync(hookPath, "utf8")).toContain(EXPECTED_HOOK_BLOCK_MESSAGE);

    const directPush = tryPush(workspace.path, workspace.branch);
    expect(directPush.status).not.toBe(0);
    expect(directPush.stderr).toContain(EXPECTED_HOOK_BLOCK_MESSAGE);
    expect(hasRemoteBranch(bare, workspace.branch)).toBe(false);
  });

  it("detects locked Red QA test tampering and empty edits with Senior Mentor Hints without running Docker CI", async () => {
    const { bare, session } = makeFixture(102);
    const workspace = await runWorkspaceAction(session.id, { action: "prepare" });

    // Tamper with the locked QA test by weakening its assertion
    const lockedTestAbsPath = path.join(workspace.path, lockedTestFile);
    writeFileSync(
      lockedTestAbsPath,
      "import { expect, test } from 'vitest';\ntest('bypassed', () => expect(true).toBe(true));\n",
    );

    const tampered = await runWorkspaceAction(session.id, { action: "verify" });
    expect(tampered.gates.lockedTestUntouched).toBe(false);
    expect(vi.mocked(runWorkspaceCI)).not.toHaveBeenCalled();
    expect(tampered.questions).toEqual([]);
    expect(tampered.approved).toBe(false);
    expect(tampered.mentorHints.some((hint) => hint.gate === "lockedTestUntouched")).toBe(true);

    const pushAfterTamper = tryPush(workspace.path, workspace.branch);
    expect(pushAfterTamper.status).not.toBe(0);
    expect(pushAfterTamper.stderr).toContain(EXPECTED_HOOK_BLOCK_MESSAGE);
    expect(hasRemoteBranch(bare, workspace.branch)).toBe(false);

    // Also detect deletion of the locked QA test
    unlinkSync(lockedTestAbsPath);
    const deletedLockedTest = await runWorkspaceAction(session.id, { action: "verify" });
    expect(deletedLockedTest.gates.lockedTestUntouched).toBe(false);
    expect(vi.mocked(runWorkspaceCI)).not.toHaveBeenCalled();
    expect(deletedLockedTest.mentorHints.some((hint) => hint.gate === "lockedTestUntouched")).toBe(true);

    // Restore the locked test and run verify with zero implementation edits
    writeFileSync(lockedTestAbsPath, acceptanceTest);
    const zeroEdits = await runWorkspaceAction(session.id, { action: "verify" });
    expect(zeroEdits.gates.lockedTestUntouched).toBe(true);
    expect(zeroEdits.gates.diffHygienePassed).toBe(false);
    expect(vi.mocked(runWorkspaceCI)).not.toHaveBeenCalled();
    expect(zeroEdits.questions).toEqual([]);
    expect(zeroEdits.approved).toBe(false);
    expect(zeroEdits.mentorHints.some((hint) => hint.gate === "diffHygienePassed")).toBe(true);
  });

  it("auto-stages saved IDE edits, surfaces Senior Mentor Hints on failing CI checks, and keeps review and push locked", async () => {
    const { bare, session } = makeFixture(103);
    const workspace = await runWorkspaceAction(session.id, { action: "prepare" });

    // Student edits and saves count.ts in their IDE without running git add or git commit
    writeFileSync(
      path.join(workspace.path, "count.ts"),
      "export const count = (items: unknown[]) => items.length;\n",
    );

    vi.mocked(runWorkspaceCI).mockResolvedValueOnce({
      lint: { ok: true, output: "lint passed" },
      tests: { ok: true, output: "tests passed" },
      acceptance: {
        ok: false,
        output:
          "FAIL tests/count.test.ts > returns zero for an empty list\nAssertionError: expected -1 to be 0",
      },
    });

    const failedVerify = await runWorkspaceAction(session.id, { action: "verify" });
    expect(vi.mocked(runWorkspaceCI)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(runWorkspaceCI)).toHaveBeenCalledWith(
      workspace.path,
      expect.any(String),
      lockedTestFile,
      "green",
    );
    expect(failedVerify.diff).toContain("+export const count = (items: unknown[]) => items.length;");
    expect(failedVerify.changedFiles).toContain("count.ts");
    expect(failedVerify.gates.lockedTestUntouched).toBe(true);
    expect(failedVerify.gates.diffHygienePassed).toBe(true);
    expect(failedVerify.gates.linterPassed).toBe(true);
    expect(failedVerify.gates.existingTestsPassed).toBe(true);
    expect(failedVerify.gates.acceptanceTestPassed).toBe(false);
    expect(failedVerify.gates.comprehensionPassed).toBe(false);
    expect(failedVerify.mentorHints.length).toBeGreaterThan(0);
    expect(failedVerify.questions).toEqual([]);
    expect(failedVerify.approved).toBe(false);

    await expect(runWorkspaceAction(session.id, { action: "push" })).rejects.toBeInstanceOf(
      WorkspaceGateError,
    );
    await expect(runWorkspaceAction(session.id, { action: "push" })).rejects.toMatchObject({
      statusCode: 409,
    });

    const directPush = tryPush(workspace.path, workspace.branch);
    expect(directPush.status).not.toBe(0);
    expect(directPush.stderr).toContain(EXPECTED_HOOK_BLOCK_MESSAGE);
    expect(hasRemoteBranch(bare, workspace.branch)).toBe(false);
  });

  it("unlocks 2 diff-grounded review questions when 5 CI gates pass, rejects wrong answers, and approves on right answers", async () => {
    const { bare, session } = makeFixture(104);
    const workspace = await runWorkspaceAction(session.id, { action: "prepare" });

    writeFileSync(
      path.join(workspace.path, "count.ts"),
      "export const count = (items: unknown[]) => items.length;\n",
    );

    vi.mocked(runWorkspaceCI).mockResolvedValueOnce(passing);

    const verified = await runWorkspaceAction(session.id, { action: "verify" });
    expect(verified.gates).toEqual({
      lockedTestUntouched: true,
      diffHygienePassed: true,
      linterPassed: true,
      existingTestsPassed: true,
      acceptanceTestPassed: true,
      comprehensionPassed: false,
    });
    expect(verified.approved).toBe(false);
    expect(verified.diff).toContain("count.ts");
    expect(verified.questions).toHaveLength(2);

    const serializedQuestions = JSON.stringify(verified.questions);
    expect(serializedQuestions).toContain("count.ts");
    expect(serializedQuestions).toContain("tests/count.test.ts");

    // Even with 5 CI gates green, direct terminal push is STILL blocked until Gate 6 passes
    const pushBeforeReview = tryPush(workspace.path, workspace.branch);
    expect(pushBeforeReview.status).not.toBe(0);
    expect(pushBeforeReview.stderr).toContain(EXPECTED_HOOK_BLOCK_MESSAGE);
    expect(hasRemoteBranch(bare, workspace.branch)).toBe(false);

    // Wrong review answers keep Gate 6 and pre-push locked
    const wrongReview = await runWorkspaceAction(session.id, {
      action: "review",
      answers: [1, 0],
    });
    expect(wrongReview.gates.comprehensionPassed).toBe(false);
    expect(wrongReview.approved).toBe(false);
    expect(Boolean(wrongReview.reviewFeedback) || wrongReview.mentorHints.length > 0).toBe(true);

    const pushAfterWrongReview = tryPush(workspace.path, workspace.branch);
    expect(pushAfterWrongReview.status).not.toBe(0);
    expect(pushAfterWrongReview.stderr).toContain(EXPECTED_HOOK_BLOCK_MESSAGE);

    // Correct review answers unlock Gate 6 and approve the exact verified commit
    const approved = await runWorkspaceAction(session.id, {
      action: "review",
      answers: [0, 1],
    });
    expect(approved.gates).toEqual({
      lockedTestUntouched: true,
      diffHygienePassed: true,
      linterPassed: true,
      existingTestsPassed: true,
      acceptanceTestPassed: true,
      comprehensionPassed: true,
    });
    expect(approved.approved).toBe(true);
    expect(approved.approvedCommit).toBeTruthy();
    expect(approved.approvedCommit).toBe(approved.headCommit);
  });

  it("revokes approval and immediately re-blocks git push on post-approval dirty edits or unverified commits", async () => {
    const { bare, session } = makeFixture(105);
    const workspace = await runWorkspaceAction(session.id, { action: "prepare" });

    writeFileSync(
      path.join(workspace.path, "count.ts"),
      "export const count = (items: unknown[]) => items.length;\n",
    );
    vi.mocked(runWorkspaceCI).mockResolvedValueOnce(passing);
    await runWorkspaceAction(session.id, { action: "verify" });
    const approved = await runWorkspaceAction(session.id, { action: "review", answers: [0, 1] });
    expect(approved.approved).toBe(true);

    // 1. Dirty edit on disk after approval immediately triggers .git/hooks/pre-push block
    writeFileSync(
      path.join(workspace.path, "count.ts"),
      "export const count = (items: unknown[]) => items.length + 1;\n",
    );

    const dirtyPush = tryPush(workspace.path, workspace.branch);
    expect(dirtyPush.status).not.toBe(0);
    expect(dirtyPush.stderr).toContain(EXPECTED_HOOK_BLOCK_MESSAGE);
    expect(hasRemoteBranch(bare, workspace.branch)).toBe(false);

    await expect(runWorkspaceAction(session.id, { action: "push" })).rejects.toMatchObject({
      statusCode: 409,
    });
    const afterDirtyRevoke = await getWorkspaceState(session.id);
    expect(afterDirtyRevoke.approved).toBe(false);

    // 2. Re-verify & re-approve, then make an unverified terminal commit after approval
    writeFileSync(
      path.join(workspace.path, "count.ts"),
      "export const count = (items: unknown[]) => items.length;\n",
    );
    vi.mocked(runWorkspaceCI).mockResolvedValueOnce(passing);
    await runWorkspaceAction(session.id, { action: "verify" });
    const reapproved = await runWorkspaceAction(session.id, { action: "review", answers: [0, 1] });
    expect(reapproved.approved).toBe(true);

    writeFileSync(path.join(workspace.path, "unverified.ts"), "export const sneaky = true;\n");
    git(workspace.path, "add", "unverified.ts");
    git(workspace.path, "commit", "-m", "Unverified commit bypassing UI");

    const unverifiedCommitPush = tryPush(workspace.path, workspace.branch);
    expect(unverifiedCommitPush.status).not.toBe(0);
    expect(unverifiedCommitPush.stderr).toContain(EXPECTED_HOOK_BLOCK_MESSAGE);
    expect(hasRemoteBranch(bare, workspace.branch)).toBe(false);

    await expect(runWorkspaceAction(session.id, { action: "push" })).rejects.toMatchObject({
      statusCode: 409,
    });
    const afterCommitRevoke = await getWorkspaceState(session.id);
    expect(afterCommitRevoke.approved).toBe(false);
  });

  it("validates HTTP boundaries (400/404) and executes end-to-end verified push via the Next.js workspace route", async () => {
    const { bare, session } = makeFixture(106);

    // 404 on unknown session id for GET & POST
    const unknownGet = await GET(makeRouteRequest("missing-session-id"), {
      params: Promise.resolve({ id: "missing-session-id" }),
    });
    expect(unknownGet.status).toBe(404);

    const unknownPost = await POST(makeRouteRequest("missing-session-id", { action: "prepare" }), {
      params: Promise.resolve({ id: "missing-session-id" }),
    });
    expect(unknownPost.status).toBe(404);

    // 400 on malformed action payloads
    const invalidActionRes = await POST(makeRouteRequest(session.id, { action: "force-push" }), {
      params: Promise.resolve({ id: session.id }),
    });
    expect(invalidActionRes.status).toBe(400);

    const invalidReviewRes = await POST(
      makeRouteRequest(session.id, { action: "review", answers: [0] }),
      { params: Promise.resolve({ id: session.id }) },
    );
    expect(invalidReviewRes.status).toBe(400);

    // GET initial workspace state
    const initialGetRes = await GET(makeRouteRequest(session.id), {
      params: Promise.resolve({ id: session.id }),
    });
    expect(initialGetRes.status).toBe(200);
    const initialPayload = (await initialGetRes.json()) as { workspace: WorkspaceState };
    expect(initialPayload.workspace.prepared).toBe(false);

    // POST prepare
    const prepareRes = await POST(makeRouteRequest(session.id, { action: "prepare" }), {
      params: Promise.resolve({ id: session.id }),
    });
    expect(prepareRes.status).toBe(200);
    const preparedPayload = (await prepareRes.json()) as { workspace: WorkspaceState };
    const workspacePath = preparedPayload.workspace.path;
    expect(preparedPayload.workspace.prepared).toBe(true);

    // Edit count.ts and POST verify
    writeFileSync(
      path.join(workspacePath, "count.ts"),
      "export const count = (items: unknown[]) => items.length;\n",
    );
    vi.mocked(runWorkspaceCI).mockResolvedValueOnce(passing);

    const verifyRes = await POST(makeRouteRequest(session.id, { action: "verify" }), {
      params: Promise.resolve({ id: session.id }),
    });
    expect(verifyRes.status).toBe(200);
    const verifiedPayload = (await verifyRes.json()) as { workspace: WorkspaceState };
    expect(verifiedPayload.workspace.approved).toBe(false);
    expect(verifiedPayload.workspace.questions).toHaveLength(2);

    // POST push before passing Gate 6 review returns 409
    const prematurePushRes = await POST(makeRouteRequest(session.id, { action: "push" }), {
      params: Promise.resolve({ id: session.id }),
    });
    expect(prematurePushRes.status).toBe(409);

    // POST review with right answers [0, 1]
    const reviewRes = await POST(
      makeRouteRequest(session.id, { action: "review", answers: [0, 1] }),
      { params: Promise.resolve({ id: session.id }) },
    );
    expect(reviewRes.status).toBe(200);
    const reviewedPayload = (await reviewRes.json()) as { workspace: WorkspaceState };
    expect(reviewedPayload.workspace.approved).toBe(true);
    expect(reviewedPayload.workspace.gates.comprehensionPassed).toBe(true);

    // POST push succeeds and updates bare Git remote with exact verified commit
    const pushRes = await POST(makeRouteRequest(session.id, { action: "push" }), {
      params: Promise.resolve({ id: session.id }),
    });
    expect(pushRes.status).toBe(200);
    const pushedPayload = (await pushRes.json()) as { workspace: WorkspaceState };
    const pushedWorkspace = pushedPayload.workspace;

    expect(pushedWorkspace.pushed).toBe(true);
    expect(pushedWorkspace.compareUrl).toMatch(/\/compare\/opendesk(?:%2F|\/)issue-106/);

    const localHead = git(workspacePath, "rev-parse", "HEAD");
    const remoteHead = git(bare, "rev-parse", `refs/heads/${pushedWorkspace.branch}`);
    expect(remoteHead).toBe(localHead);
    expect(remoteHead).toBe(pushedWorkspace.approvedCommit);
  });
});
