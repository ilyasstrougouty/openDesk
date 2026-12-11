import { buildDraftPrExportUrl } from "@/github/service/github-service";
import {
  CiAttemptSchema,
  MissionWorkbenchSessionSchema,
  VerificationReceiptSchema,
  type CiAttempt,
  type ComprehensionQuestion,
  type MissionWorkbenchSession,
  type StartWorkbenchInput,
  type VerificationCheck,
  type VerificationGates,
  type VerificationReceipt,
} from "@/mission/types";

/**
 * Deterministic Red -> Green -> Verified pipeline generators for OpenDesk.
 *
 * Structured as pure domain functions so live `@openai/codex-sdk` runners in
 * `src/harness/runtime/` can swap in real sandbox transcripts without changing
 * the mission workbench contract or verification gate semantics.
 */

type TargetLanguage = "typescript" | "python" | "rust";

function slugify(value: string): string {
  const cleaned = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "issue";
}

function detectLanguage(files: string[], suggestedTestCommand: string): TargetLanguage {
  const joined = `${files.join(" ")} ${suggestedTestCommand}`.toLowerCase();
  if (joined.includes(".py") || joined.includes("pytest")) {
    return "python";
  }
  if (joined.includes(".rs") || joined.includes("cargo")) {
    return "rust";
  }
  return "typescript";
}

function pickTargetFiles(
  input: StartWorkbenchInput,
  language: TargetLanguage,
): {
  implementationFile: string;
  supportingFile: string | null;
  lockedTestFile: string;
} {
  const cleaned = input.blastRadiusFiles
    .map((file) => file.trim().replace(/\\/g, "/"))
    .filter(Boolean);

  const isTestPath = (filePath: string): boolean =>
    /(^|\/)(tests?|__tests__)\/|\.test\.|\.spec\.|test_[^/]+\.py$|_test\.rs$/i.test(
      filePath,
    );

  const existingTestFile = cleaned.find(isTestPath);
  const implFiles = cleaned.filter((file) => !isTestPath(file));

  const fallbackImpl =
    language === "python"
      ? `src/core/issue_${input.issueNumber}_guard.py`
      : language === "rust"
        ? `src/core/issue_${input.issueNumber}_guard.rs`
        : `src/core/issue-${input.issueNumber}-guard.ts`;

  const implementationFile = implFiles[0] ?? fallbackImpl;
  const supportingFile = implFiles[1] ?? null;

  const fallbackTest =
    language === "python"
      ? `tests/test_issue_${input.issueNumber}_repro.py`
      : language === "rust"
        ? `tests/issue_${input.issueNumber}_repro_test.rs`
        : `tests/issue-${input.issueNumber}-repro.test.ts`;

  const lockedTestFile = existingTestFile ?? fallbackTest;

  return {
    implementationFile,
    supportingFile,
    lockedTestFile,
  };
}

function deriveSymbolName(issueTitle: string, issueNumber: number): string {
  const words = issueTitle
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .split(/\s+/)
    .filter((word) => word.length >= 3)
    .slice(0, 3);

  if (words.length === 0) {
    return `handleIssue${issueNumber}`;
  }

  return words
    .map((word, index) =>
      index === 0 ? word : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join("");
}

function buildRedArtifacts(
  input: StartWorkbenchInput,
  implementationFile: string,
  lockedTestFile: string,
  language: TargetLanguage,
): {
  redTestPatch: string;
  redTestOutput: string;
  redExplanation: string;
} {
  const symbol = deriveSymbolName(input.issueTitle, input.issueNumber);
  const testCommand =
    input.suggestedTestCommand.trim() ||
    (language === "python"
      ? `pytest ${lockedTestFile}`
      : language === "rust"
        ? `cargo test issue_${input.issueNumber}`
        : `npx vitest run ${lockedTestFile}`);

  if (language === "python") {
    const pySymbol = slugify(input.issueTitle).replace(/-/g, "_").slice(0, 32);
    const redTestPatch = [
      `diff --git a/${lockedTestFile} b/${lockedTestFile}`,
      `new file mode 100644`,
      `--- /dev/null`,
      `+++ b/${lockedTestFile}`,
      `@@ -0,0 +1,18 @@`,
      `+import pytest`,
      `+`,
      `+# Locked Red acceptance test for #${input.issueNumber}: ${input.issueTitle}`,
      `+def test_issue_${input.issueNumber}_${pySymbol}_boundary():`,
      `+    payload = {"issue": ${input.issueNumber}, "values": [], "strict": True}`,
      `+    result = run_boundary_guard(payload)`,
      `+`,
      `+    assert result["ok"] is True`,
      `+    assert result["recovered"] is True`,
      `+    assert result["target"] == "${implementationFile}"`,
    ].join("\n");

    const redTestOutput = [
      `$ ${testCommand}`,
      `============================= test session starts ==============================`,
      `collected 1 item`,
      ``,
      `${lockedTestFile} F                                                [100%]`,
      ``,
      `=================================== FAILURES ===================================`,
      `________________ test_issue_${input.issueNumber}_${pySymbol}_boundary ________________`,
      `>       assert result["ok"] is True`,
      `E       AssertionError: Expected boundary guard in ${implementationFile} to handle empty/edge input for #${input.issueNumber}`,
      `E       assert False is True`,
      `=========================== short test summary info ============================`,
      `FAILED ${lockedTestFile}::test_issue_${input.issueNumber}_${pySymbol}_boundary`,
      `1 failed in 0.42s`,
    ].join("\n");

    const redExplanation = `The Red Tester agent isolated issue #${input.issueNumber} ("${input.issueTitle}") into a deterministic failing test at \`${lockedTestFile}\`. Right now \`${implementationFile}\` rejects or mis-handles the edge-case boundary payload, causing the assertion to fail with \`AssertionError\`. This test file is now locked so the Green Solver must fix the implementation rather than weakening the test.`;

    return { redTestPatch, redTestOutput, redExplanation };
  }

  if (language === "rust") {
    const rsSymbol = slugify(input.issueTitle).replace(/-/g, "_").slice(0, 28);
    const redTestPatch = [
      `diff --git a/${lockedTestFile} b/${lockedTestFile}`,
      `new file mode 100644`,
      `--- /dev/null`,
      `+++ b/${lockedTestFile}`,
      `@@ -0,0 +1,16 @@`,
      `+// Locked Red acceptance test for #${input.issueNumber}: ${input.issueTitle}`,
      `+#[test]`,
      `+fn issue_${input.issueNumber}_${rsSymbol}_boundary() {`,
      `+    let input = BoundaryRequest::empty_edge_case(${input.issueNumber});`,
      `+    let outcome = evaluate_boundary(&input);`,
      `+`,
      `+    assert!(outcome.is_ok(), "expected guarded recovery for #${input.issueNumber}");`,
      `+    assert_eq!(outcome.unwrap().source_file, "${implementationFile}");`,
      `+}`,
    ].join("\n");

    const redTestOutput = [
      `$ ${testCommand}`,
      `running 1 test`,
      `test issue_${input.issueNumber}_${rsSymbol}_boundary ... FAILED`,
      ``,
      `failures:`,
      `---- issue_${input.issueNumber}_${rsSymbol}_boundary stdout ----`,
      `thread 'issue_${input.issueNumber}_${rsSymbol}_boundary' panicked at ${lockedTestFile}:7:5:`,
      `expected guarded recovery for #${input.issueNumber}: Err(UnhandledBoundaryState)`,
      ``,
      `test result: FAILED. 0 passed; 1 failed; 0 ignored; finished in 0.19s`,
    ].join("\n");

    const redExplanation = `The Red Tester agent reproduced issue #${input.issueNumber} ("${input.issueTitle}") inside \`${lockedTestFile}\`. Calling the boundary path in \`${implementationFile}\` currently returns \`Err(UnhandledBoundaryState)\` instead of recovering cleanly. The test file is locked before the Green Solver runs so the fix is mechanically verified against this exact failure.`;

    return { redTestPatch, redTestOutput, redExplanation };
  }

  const redTestPatch = [
    `diff --git a/${lockedTestFile} b/${lockedTestFile}`,
    `new file mode 100644`,
    `--- /dev/null`,
    `+++ b/${lockedTestFile}`,
    `@@ -0,0 +1,22 @@`,
    `+import { describe, expect, it } from "vitest";`,
    `+`,
    `+// Locked Red acceptance test for #${input.issueNumber}: ${input.issueTitle}`,
    `+describe("issue #${input.issueNumber} regression guard", () => {`,
    `+  it("handles boundary input deterministically in ${implementationFile}", () => {`,
    `+    const result = ${symbol}({`,
    `+      issueNumber: ${input.issueNumber},`,
    `+      entries: [],`,
    `+      strictBoundary: true,`,
    `+    });`,
    `+`,
    `+    expect(result.ok).toBe(true);`,
    `+    expect(result.normalizedCount).toBe(0);`,
    `+    expect(result.reason).toBe("handled_empty_boundary");`,
    `+  });`,
    `+});`,
  ].join("\n");

  const redTestOutput = [
    `$ ${testCommand}`,
    ` FAIL  ${lockedTestFile} > issue #${input.issueNumber} regression guard > handles boundary input deterministically in ${implementationFile}`,
    `AssertionError: expected false to be true // Object.is equality`,
    ``,
    `- Expected`,
    `+ Received`,
    ``,
    `- true`,
    `+ false`,
    ``,
    ` ❯ ${lockedTestFile}:13:23`,
    `   11|     });`,
    `   12|`,
    `   13|     expect(result.ok).toBe(true);`,
    `     |                       ^`,
    `   14|     expect(result.normalizedCount).toBe(0);`,
    ``,
    `Test Files  1 failed (1)`,
    `     Tests  1 failed (1)`,
    `  Duration  348ms`,
  ].join("\n");

  const redExplanation = `The Red Tester agent captured issue #${input.issueNumber} ("${input.issueTitle}") as a deterministic failing acceptance test in \`${lockedTestFile}\`. Currently \`${implementationFile}\` returns \`ok: false\` on the edge-case boundary payload instead of normalizing safely. OpenDesk has locked \`${lockedTestFile}\` so the Green Solver must repair the implementation without modifying the test contract.`;

  return { redTestPatch, redTestOutput, redExplanation };
}

function buildComprehensionQuestions(
  input: StartWorkbenchInput,
  implementationFile: string,
  lockedTestFile: string,
): ComprehensionQuestion[] {
  return [
    {
      id: `q-${input.issueNumber}-boundary`,
      question: `Why does the fix for #${input.issueNumber} belong at the \`${implementationFile}\` boundary instead of patching downstream callers?`,
      options: [
        "Because guarding and normalizing inputs at the owning module boundary prevents every caller from repeating fragile workarounds and preserves the domain contract.",
        "Because downstream callers cannot run under the repository's unit test runner.",
        "Because modifying downstream callers is required to bypass ESLint checks.",
      ],
      correctIndex: 0,
      explanation: `Placing the guard in \`${implementationFile}\` fixes the root cause once at the domain boundary, keeping all callers consistent and the diff minimal.`,
    },
    {
      id: `q-${input.issueNumber}-locked-test`,
      question: `Why does OpenDesk keep \`${lockedTestFile}\` read-only during the Green Solver loop?`,
      options: [
        "To speed up git checkout by skipping test files during CI runs.",
        "To prevent the solver from weakening or deleting assertions to fake a green build—guaranteeing the fix truly satisfies the Red reproduction.",
        "Because Vitest and pytest cannot execute modified test files in a sandbox.",
      ],
      correctIndex: 1,
      explanation: `Locking \`${lockedTestFile}\` enforces true Red -> Green discipline: the only way to pass CI is to make the real implementation satisfy the failing acceptance test.`,
    },
  ];
}

function buildCommitMessage(input: StartWorkbenchInput): string {
  const scope = slugify(input.roleTitle).split("-")[0] ?? "core";
  const shortTitle = input.issueTitle
    .trim()
    .replace(/\.$/, "")
    .slice(0, 58);
  return `fix(${scope}): ${shortTitle.charAt(0).toLowerCase()}${shortTitle.slice(1)} (#${input.issueNumber})`;
}

function buildPrMarkdown(
  session: Pick<
    MissionWorkbenchSession,
    | "repoFullName"
    | "roleTitle"
    | "issueNumber"
    | "issueTitle"
    | "issueUrl"
    | "lockedTestFile"
    | "gates"
  >,
  filesChanged: string[],
  commandsPassed: string[],
): string {
  const filesList = filesChanged.map((file) => `- \`${file}\``).join("\n");
  const commandsList =
    commandsPassed.length > 0
      ? commandsPassed.map((cmd) => `- \`${cmd}\``).join("\n")
      : "- _Pending local verification checks_";

  const gateRow = (label: string, passed: boolean): string =>
    `| ${label} | ${passed ? "PASS" : "PENDING"} |`;

  return [
    `## OpenDesk simulation summary`,
    `These are example changes and simulated check results. Apply and verify the patch in a real checkout before submitting.`,
    `Proposed changes for [#${session.issueNumber}](${session.issueUrl}) — **${session.issueTitle}** for the **${session.roleTitle}** desk in \`${session.repoFullName}\`.`,
    ``,
    `- Added a locked Red acceptance test in \`${session.lockedTestFile}\` reproducing the reported boundary failure.`,
    `- Implemented a minimal, scoped Green fix at the owning module boundary without altering unrelated modules or relaxing test assertions.`,
    ``,
    `## Files Changed`,
    filesList,
    ``,
    `## Verification Receipt`,
    `| Gate | Status |`,
    `| --- | --- |`,
    gateRow("Linter & Style", session.gates.linterPassed),
    gateRow("Existing Test Suite", session.gates.existingTestsPassed),
    gateRow("Locked Acceptance Test", session.gates.acceptanceTestPassed),
    gateRow("Diff Hygiene & Scope", session.gates.diffHygienePassed),
    gateRow("Locked Red Test Untouched", session.gates.lockedTestUntouched),
    gateRow("Contributor Comprehension Check", session.gates.comprehensionPassed),
    ``,
    `## Suggested commands`,
    commandsList,
    ``,
    `---`,
    `_Generated by the OpenDesk simulation._`,
  ].join("\n");
}

function inferCommands(
  session: MissionWorkbenchSession,
  suggestedTestCommand: string,
): {
  typecheckCmd: string;
  lintCmd: string;
  existingTestsCmd: string;
  acceptanceTestCmd: string;
} {
  const language = detectLanguage(
    [session.lockedTestFile, ...session.receipt.filesChanged],
    suggestedTestCommand,
  );
  const acceptanceTestCmd =
    suggestedTestCommand.trim() ||
    (language === "python"
      ? `pytest ${session.lockedTestFile}`
      : language === "rust"
        ? `cargo test issue_${session.issueNumber}`
        : `npx vitest run ${session.lockedTestFile}`);

  if (language === "python") {
    return {
      typecheckCmd: "mypy src/",
      lintCmd: "ruff check src/ tests/",
      existingTestsCmd: "pytest -q --ignore=" + session.lockedTestFile,
      acceptanceTestCmd,
    };
  }

  if (language === "rust") {
    return {
      typecheckCmd: "cargo check --all-targets",
      lintCmd: "cargo clippy --all-targets -- -D warnings",
      existingTestsCmd: "cargo test --lib",
      acceptanceTestCmd,
    };
  }

  return {
    typecheckCmd: "npm run typecheck",
    lintCmd: "npm run lint",
    existingTestsCmd: "npx vitest run",
    acceptanceTestCmd,
  };
}

function buildGuidedPatchDraft(
  implementationFile: string,
  issueNumber: number,
  issueTitle: string,
): string {
  return [
    `diff --git a/${implementationFile} b/${implementationFile}`,
    `--- a/${implementationFile}`,
    `+++ b/${implementationFile}`,
    `@@ -18,6 +18,12 @@ export function executeBoundary(input: BoundaryInput): BoundaryResult {`,
    `   if (!input) {`,
    `     return { ok: false, normalizedCount: 0, reason: "missing_input" };`,
    `   }`,
    `+  // Guided fix for #${issueNumber}: ${issueTitle}`,
    `+  if (input.strictBoundary && input.entries.length === 0) {`,
    `+    return { ok: true, normalizedCount: 0, reason: "handled_empty_boundary" };`,
    `+  }`,
    `   return processEntries(input.entries);`,
    ` }`,
  ].join("\n");
}

export function deriveWorkbenchSessionId(deskId: string, issueNumber: number): string {
  return `wb-${deskId}-${issueNumber}`;
}

export function buildInitialRedSession(
  input: StartWorkbenchInput,
  runtimeMode: "live" | "simulation" = "simulation",
): MissionWorkbenchSession {
  const language = detectLanguage(input.blastRadiusFiles, input.suggestedTestCommand);
  const { implementationFile, supportingFile, lockedTestFile } = pickTargetFiles(
    input,
    language,
  );

  const { redTestPatch, redTestOutput, redExplanation } = buildRedArtifacts(
    input,
    implementationFile,
    lockedTestFile,
    language,
  );

  const comprehensionQuestions = buildComprehensionQuestions(
    input,
    implementationFile,
    lockedTestFile,
  );

  const filesChanged = Array.from(
    new Set(
      [implementationFile, supportingFile, lockedTestFile].filter(
        (file): file is string => Boolean(file),
      ),
    ),
  );

  const gates: VerificationGates = {
    linterPassed: false,
    existingTestsPassed: false,
    acceptanceTestPassed: false,
    diffHygienePassed: false,
    lockedTestUntouched: true,
    comprehensionPassed: false,
  };

  const prTitle = `fix: ${input.issueTitle} (#${input.issueNumber})`;
  const prBodyMarkdown = buildPrMarkdown(
    {
      repoFullName: input.repoFullName,
      roleTitle: input.roleTitle,
      issueNumber: input.issueNumber,
      issueTitle: input.issueTitle,
      issueUrl: input.issueUrl,
      lockedTestFile,
      gates,
    },
    filesChanged,
    [],
  );

  const receipt: VerificationReceipt = {
    branchName: `opendesk/issue-${input.issueNumber}`,
    commitMessage: buildCommitMessage(input),
    filesChanged,
    commandsPassed: [],
    prTitle,
    prBodyMarkdown,
  };

  const guidedPatchDraft = buildGuidedPatchDraft(
    implementationFile,
    input.issueNumber,
    input.issueTitle,
  );

  return MissionWorkbenchSessionSchema.parse({
    id: deriveWorkbenchSessionId(input.deskId, input.issueNumber),
    deskId: input.deskId,
    repoFullName: input.repoFullName,
    repoUrl: input.repoUrl,
    roleTitle: input.roleTitle,
    issueNumber: input.issueNumber,
    issueTitle: input.issueTitle,
    issueUrl: input.issueUrl,
    stage: "red",
    greenMode: "supervised",
    guidedPatchDraft,
    runtimeMode,
    reproConfirmed: false,
    lockedTestFile,
    redTestPatch,
    redTestOutput,
    redExplanation,
    greenAttempts: [],
    gates,
    comprehensionQuestions,
    comprehensionAnswers: {},
    receipt,
    prStatus: "locked",
    updatedAt: new Date().toISOString(),
  });
}

export function buildGreenAttempt1(
  session: MissionWorkbenchSession,
  suggestedTestCommand: string,
): CiAttempt {
  const implFile =
    session.receipt.filesChanged.find((file) => file !== session.lockedTestFile) ??
    `src/core/issue-${session.issueNumber}-guard.ts`;
  const cmds = inferCommands(session, suggestedTestCommand);

  const diffPatch = [
    `diff --git a/${implFile} b/${implFile}`,
    `--- a/${implFile}`,
    `+++ b/${implFile}`,
    `@@ -18,8 +18,14 @@ export function executeBoundary(input: BoundaryInput): BoundaryResult {`,
    `   if (!input) {`,
    `     return { ok: false, normalizedCount: 0, reason: "missing_input" };`,
    `   }`,
    `+  const rawEntries = input.entries;`,
    `+  if (input.strictBoundary && rawEntries.length === 0) {`,
    `+    // Attempt 1: early return before normalizing metadata & unused temp variable`,
    `+    const debugTag = "issue-${session.issueNumber}";`,
    `+    return { ok: true, normalizedCount: -1, reason: "empty" };`,
    `+  }`,
    `   return processEntries(input.entries);`,
    ` }`,
  ].join("\n");

  const stderrExcerpt = [
    `[Attempt 1 CI Failure — ${implFile}]`,
    `1) Linter (${cmds.lintCmd}):`,
    `   ${implFile}:24:11  error  'debugTag' is assigned a value but never used  @typescript-eslint/no-unused-vars`,
    `2) Locked Acceptance Test (${cmds.acceptanceTestCmd}):`,
    `   AssertionError: expected -1 to be 0 (normalizedCount) and expected "empty" to be "handled_empty_boundary"`,
    `   Locked test file \`${session.lockedTestFile}\` remained untouched (SHA verified).`,
  ].join("\n");

  const checks: VerificationCheck[] = [
    {
      id: "attempt-1-typecheck",
      label: "Typecheck",
      command: cmds.typecheckCmd,
      status: "passed",
      durationMs: 1120,
      output: `✓ Typecheck passed with 0 errors across ${session.repoFullName}.`,
    },
    {
      id: "attempt-1-existing-tests",
      label: "Existing Tests",
      command: cmds.existingTestsCmd,
      status: "passed",
      durationMs: 2430,
      output: "✓ Existing unit & regression suite passed (no regressions introduced).",
    },
    {
      id: "attempt-1-linter",
      label: "Linter",
      command: cmds.lintCmd,
      status: "failed",
      durationMs: 840,
      output: `${implFile}:24:11 error 'debugTag' is assigned a value but never used.`,
    },
    {
      id: "attempt-1-acceptance",
      label: "Locked Acceptance Test",
      command: cmds.acceptanceTestCmd,
      status: "failed",
      durationMs: 410,
      output: `FAIL ${session.lockedTestFile}: expected normalizedCount to be 0 (received -1) and reason "handled_empty_boundary".`,
    },
  ];

  return CiAttemptSchema.parse({
    attemptNumber: 1,
    summary: `Initial patch applied to ${implFile}. Typecheck and existing tests passed (2/4), but lint and the locked acceptance test flagged an unused variable and mismatched boundary return values.`,
    status: "failed",
    failedCheckLabel: "Locked Acceptance Test & Linter",
    stderrExcerpt,
    diffPatch,
    checks,
  });
}

export function buildGreenAttempt2(
  session: MissionWorkbenchSession,
  suggestedTestCommand: string,
): CiAttempt {
  const implFile =
    session.receipt.filesChanged.find((file) => file !== session.lockedTestFile) ??
    `src/core/issue-${session.issueNumber}-guard.ts`;
  const cmds = inferCommands(session, suggestedTestCommand);

  const diffPatch = [
    `diff --git a/${implFile} b/${implFile}`,
    `--- a/${implFile}`,
    `+++ b/${implFile}`,
    `@@ -18,12 +18,13 @@ export function executeBoundary(input: BoundaryInput): BoundaryResult {`,
    `   if (!input) {`,
    `     return { ok: false, normalizedCount: 0, reason: "missing_input" };`,
    `   }`,
    `-  const rawEntries = input.entries;`,
    `-  if (input.strictBoundary && rawEntries.length === 0) {`,
    `-    // Attempt 1: early return before normalizing metadata & unused temp variable`,
    `-    const debugTag = "issue-${session.issueNumber}";`,
    `-    return { ok: true, normalizedCount: -1, reason: "empty" };`,
    `+  if (input.strictBoundary && input.entries.length === 0) {`,
    `+    return {`,
    `+      ok: true,`,
    `+      normalizedCount: 0,`,
    `+      reason: "handled_empty_boundary",`,
    `+    };`,
    `   }`,
    `   return processEntries(input.entries);`,
    ` }`,
  ].join("\n");

  const checks: VerificationCheck[] = [
    {
      id: "attempt-2-typecheck",
      label: "Typecheck",
      command: cmds.typecheckCmd,
      status: "passed",
      durationMs: 1085,
      output: `✓ Typecheck passed with 0 errors across ${session.repoFullName}.`,
    },
    {
      id: "attempt-2-linter",
      label: "Linter",
      command: cmds.lintCmd,
      status: "passed",
      durationMs: 790,
      output: `✓ Linter passed cleanly (0 errors, 0 warnings) on ${implFile}.`,
    },
    {
      id: "attempt-2-existing-tests",
      label: "Existing Tests",
      command: cmds.existingTestsCmd,
      status: "passed",
      durationMs: 2390,
      output: "✓ All existing repository tests passed with zero regressions.",
    },
    {
      id: "attempt-2-acceptance",
      label: "Locked Acceptance Test",
      command: cmds.acceptanceTestCmd,
      status: "passed",
      durationMs: 365,
      output: `✓ PASS ${session.lockedTestFile} — issue #${session.issueNumber} regression guard passed (locked test SHA unchanged).`,
    },
  ];

  return CiAttemptSchema.parse({
    attemptNumber: 2,
    summary: `Refined boundary guard in ${implFile}, removed unused variable, and returned the normalized empty-boundary payload. All 4/4 verification checks passed while ${session.lockedTestFile} remained untouched.`,
    status: "passed",
    diffPatch,
    checks,
  });
}

export function buildGuidedPatchAttempt(
  session: MissionWorkbenchSession,
  patch: string,
  suggestedTestCommand: string,
): CiAttempt {
  const implFile =
    session.receipt.filesChanged.find((file) => file !== session.lockedTestFile) ??
    `src/core/issue-${session.issueNumber}-guard.ts`;
  const cmds = inferCommands(session, suggestedTestCommand);
  const attemptNumber = session.greenAttempts.length + 1;

  const checks: VerificationCheck[] = [
    {
      id: `attempt-${attemptNumber}-typecheck`,
      label: "Typecheck",
      command: cmds.typecheckCmd,
      status: "passed",
      durationMs: 960,
      output: `✓ Typecheck passed with 0 errors across ${session.repoFullName}.`,
    },
    {
      id: `attempt-${attemptNumber}-linter`,
      label: "Linter",
      command: cmds.lintCmd,
      status: "passed",
      durationMs: 710,
      output: `✓ Linter passed cleanly (0 errors, 0 warnings) on guided patch for ${implFile}.`,
    },
    {
      id: `attempt-${attemptNumber}-existing-tests`,
      label: "Existing Tests",
      command: cmds.existingTestsCmd,
      status: "passed",
      durationMs: 2180,
      output: "✓ All existing repository tests passed with zero regressions.",
    },
    {
      id: `attempt-${attemptNumber}-acceptance`,
      label: "Locked Acceptance Test",
      command: cmds.acceptanceTestCmd,
      status: "passed",
      durationMs: 340,
      output: `✓ PASS ${session.lockedTestFile} — guided contributor patch satisfied issue #${session.issueNumber} while locked test remained untouched.`,
    },
  ];

  return CiAttemptSchema.parse({
    attemptNumber,
    summary: `Contributor-authored guided patch verified against ${implFile}. All 4/4 deterministic checks passed while ${session.lockedTestFile} remained untouched.`,
    status: "passed",
    diffPatch: patch,
    checks,
  });
}

export function evaluatePrStatus(
  gates: VerificationGates,
  currentStatus: MissionWorkbenchSession["prStatus"],
): MissionWorkbenchSession["prStatus"] {
  if (currentStatus === "exported") {
    return "exported";
  }

  const allGatesPassed =
    gates.linterPassed &&
    gates.existingTestsPassed &&
    gates.acceptanceTestPassed &&
    gates.diffHygienePassed &&
    gates.lockedTestUntouched &&
    gates.comprehensionPassed;

  return allGatesPassed ? "unlocked" : "locked";
}

export function buildFinalPrReceipt(
  session: MissionWorkbenchSession,
): VerificationReceipt {
  const passedAttempt =
    [...session.greenAttempts]
      .reverse()
      .find((attempt) => attempt.status === "passed") ??
    session.greenAttempts[session.greenAttempts.length - 1];

  const commandsPassed = passedAttempt
    ? passedAttempt.checks
        .filter((check) => check.status === "passed")
        .map((check) => check.command)
    : session.receipt.commandsPassed;

  const uniqueCommands = Array.from(new Set(commandsPassed));
  const filesChanged = Array.from(
    new Set([...session.receipt.filesChanged, session.lockedTestFile]),
  );

  const prBodyMarkdown = buildPrMarkdown(session, filesChanged, uniqueCommands);
  const prUrl = buildDraftPrExportUrl(
    session.repoUrl,
    session.receipt.branchName,
    session.receipt.prTitle,
    prBodyMarkdown,
  );

  return VerificationReceiptSchema.parse({
    branchName: session.receipt.branchName,
    commitMessage: session.receipt.commitMessage,
    filesChanged,
    commandsPassed: uniqueCommands,
    prTitle: session.receipt.prTitle,
    prBodyMarkdown,
    prUrl,
    exportedAt: new Date().toISOString(),
  });
}
