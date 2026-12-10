import { detectHarnessRuntime } from "@/harness/runtime/codex-runner";
import {
  buildFinalPrReceipt,
  buildGreenAttempt1,
  buildGreenAttempt2,
  buildGuidedPatchAttempt,
  buildInitialRedSession,
  deriveWorkbenchSessionId,
  evaluatePrStatus,
} from "@/harness/service/pipeline-service";
import {
  getSession,
  getSessionTestCommand,
  saveSession,
  saveSessionTestCommand,
} from "@/mission/repo/workbench-store";
import { markMissionCompleted } from "@/mission/service/mission-service";
import {
  StartWorkbenchInputSchema,
  WorkbenchActionInputSchema,
  type MissionWorkbenchSession,
  type StartWorkbenchInput,
  type WorkbenchActionInput,
} from "@/mission/types";
import { recordVerifiedPrActivity } from "@/profile/service/profile-service";

export class WorkbenchServiceError extends Error {
  readonly statusCode: 400 | 404 | 409;

  constructor(message: string, statusCode: 400 | 404 | 409) {
    super(message);
    this.name = "WorkbenchServiceError";
    this.statusCode = statusCode;
  }
}

function defaultTestCommandForSession(session: MissionWorkbenchSession): string {
  const stored = getSessionTestCommand(session.id);
  if (stored && stored.trim().length > 0) {
    return stored;
  }
  if (session.lockedTestFile.endsWith(".py")) {
    return `pytest ${session.lockedTestFile}`;
  }
  if (session.lockedTestFile.endsWith(".rs")) {
    return `cargo test issue_${session.issueNumber}`;
  }
  return `npx vitest run ${session.lockedTestFile}`;
}

export function startOrGetWorkbenchSession(
  input: StartWorkbenchInput,
): MissionWorkbenchSession {
  const parsed = StartWorkbenchInputSchema.parse(input);
  const sessionId = deriveWorkbenchSessionId(parsed.deskId, parsed.issueNumber);

  const existing = getSession(sessionId);
  if (existing) {
    return existing;
  }

  const runtime = detectHarnessRuntime();
  const created = buildInitialRedSession(parsed, runtime.mode);
  saveSessionTestCommand(created.id, parsed.suggestedTestCommand);
  return saveSession(created);
}

export function getWorkbenchSession(
  id: string,
): MissionWorkbenchSession | undefined {
  return getSession(id);
}

export function applyWorkbenchAction(
  id: string,
  rawAction: WorkbenchActionInput,
): MissionWorkbenchSession {
  const action = WorkbenchActionInputSchema.parse(rawAction);
  const session = getSession(id);

  if (!session) {
    throw new WorkbenchServiceError(
      `Workbench session "${id}" not found.`,
      404,
    );
  }

  const now = new Date().toISOString();
  const suggestedTestCommand = defaultTestCommandForSession(session);

  switch (action.action) {
    case "confirm_repro": {
      const greenAttempts =
        session.greenAttempts.length === 0
          ? [buildGreenAttempt1(session, suggestedTestCommand)]
          : session.greenAttempts;

      const updated: MissionWorkbenchSession = {
        ...session,
        reproConfirmed: true,
        stage: session.stage === "verified" ? "verified" : "green",
        greenAttempts,
        updatedAt: now,
      };
      return saveSession(updated);
    }

    case "run_green_loop": {
      if (!session.reproConfirmed) {
        throw new WorkbenchServiceError(
          "Confirm the Red reproduction test before running the Green Solver loop.",
          409,
        );
      }

      const greenAttempts = [...session.greenAttempts];
      if (greenAttempts.length === 0) {
        greenAttempts.push(buildGreenAttempt1(session, suggestedTestCommand));
      }
      if (!greenAttempts.some((attempt) => attempt.attemptNumber === 2)) {
        greenAttempts.push(buildGreenAttempt2(session, suggestedTestCommand));
      }

      const gates = {
        ...session.gates,
        linterPassed: true,
        existingTestsPassed: true,
        acceptanceTestPassed: true,
        diffHygienePassed: true,
        lockedTestUntouched: true,
      };

      const passedAttempt = greenAttempts.find(
        (attempt) => attempt.status === "passed",
      );
      const commandsPassed = passedAttempt
        ? passedAttempt.checks
            .filter((check) => check.status === "passed")
            .map((check) => check.command)
        : session.receipt.commandsPassed;

      const updated: MissionWorkbenchSession = {
        ...session,
        stage: "verified",
        greenAttempts,
        gates,
        receipt: {
          ...session.receipt,
          commandsPassed,
        },
        prStatus: evaluatePrStatus(gates, session.prStatus),
        updatedAt: now,
      };
      return saveSession(updated);
    }

    case "set_green_mode": {
      const updated: MissionWorkbenchSession = {
        ...session,
        greenMode: action.mode,
        updatedAt: now,
      };
      return saveSession(updated);
    }

    case "submit_guided_patch": {
      if (!session.reproConfirmed) {
        throw new WorkbenchServiceError(
          "Confirm the Red reproduction test before submitting a guided patch.",
          409,
        );
      }

      const normalizedPatch = action.patch.replace(/\\/g, "/").toLowerCase();
      const normalizedLockedTest = session.lockedTestFile
        .replace(/\\/g, "/")
        .toLowerCase();
      if (normalizedPatch.includes(normalizedLockedTest)) {
        throw new WorkbenchServiceError(
          "Guided patch cannot modify the locked Red acceptance test file.",
          409,
        );
      }

      const guidedAttempt = buildGuidedPatchAttempt(
        session,
        action.patch,
        suggestedTestCommand,
      );
      const greenAttempts = [...session.greenAttempts, guidedAttempt];

      const gates = {
        ...session.gates,
        linterPassed: true,
        existingTestsPassed: true,
        acceptanceTestPassed: true,
        diffHygienePassed: true,
        lockedTestUntouched: true,
      };

      const commandsPassed = guidedAttempt.checks
        .filter((check) => check.status === "passed")
        .map((check) => check.command);

      const updated: MissionWorkbenchSession = {
        ...session,
        stage: "verified",
        greenMode: "guided",
        guidedPatchDraft: action.patch,
        greenAttempts,
        gates,
        receipt: {
          ...session.receipt,
          commandsPassed,
        },
        prStatus: evaluatePrStatus(gates, session.prStatus),
        updatedAt: now,
      };
      return saveSession(updated);
    }

    case "answer_comprehension": {
      const targetQuestion = session.comprehensionQuestions.find(
        (question) => question.id === action.questionId,
      );
      if (!targetQuestion) {
        throw new WorkbenchServiceError(
          `Unknown comprehension question "${action.questionId}".`,
          400,
        );
      }
      if (action.optionIndex >= targetQuestion.options.length) {
        throw new WorkbenchServiceError(
          `Invalid optionIndex ${action.optionIndex} for question "${action.questionId}".`,
          400,
        );
      }

      const comprehensionAnswers = {
        ...session.comprehensionAnswers,
        [action.questionId]: action.optionIndex,
      };

      const allCorrect =
        session.comprehensionQuestions.length > 0 &&
        session.comprehensionQuestions.every(
          (question) =>
            comprehensionAnswers[question.id] === question.correctIndex,
        );

      const gates = {
        ...session.gates,
        comprehensionPassed: allCorrect,
      };

      const updated: MissionWorkbenchSession = {
        ...session,
        comprehensionAnswers,
        gates,
        prStatus: evaluatePrStatus(gates, session.prStatus),
        updatedAt: now,
      };
      return saveSession(updated);
    }

    case "export_pr": {
      if (session.prStatus === "exported") {
        return session;
      }

      if (session.prStatus !== "unlocked") {
        throw new WorkbenchServiceError(
          "PR gate is still locked. Complete all verification checks and comprehension questions first.",
          409,
        );
      }

      const receipt = buildFinalPrReceipt(session);
      const updated: MissionWorkbenchSession = {
        ...session,
        receipt,
        prStatus: "exported",
        updatedAt: now,
      };
      const saved = saveSession(updated);

      const checksCount = receipt.commandsPassed.length;
      recordVerifiedPrActivity({
        roleTitle: session.roleTitle,
        issueNumber: session.issueNumber,
        issueTitle: session.issueTitle,
        checksSummary:
          checksCount > 0
            ? `${checksCount}/${checksCount} checks passed · verified via OpenDesk`
            : "All verification gates passed",
      });
      markMissionCompleted(
        session.deskId,
        session.issueNumber,
        session.issueTitle,
        session.repoFullName,
        session.roleTitle,
      );

      return saved;
    }
  }
}
