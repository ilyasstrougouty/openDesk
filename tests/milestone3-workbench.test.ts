import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { GET as getDashboard } from "@/app/api/dashboard/route";
import { POST as postWorkbenchAction } from "@/app/api/missions/workbench/[id]/action/route";
import { POST as startWorkbench } from "@/app/api/missions/workbench/route";
import { MissionWorkbenchSessionSchema } from "@/mission/types";

function buildStartRequest(issueNumber = 9042) {
  return new Request("http://localhost/api/missions/workbench", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      deskId: "desk-opendesk-m3-verifier",
      repoFullName: "vercel/next.js",
      repoUrl: "https://github.com/vercel/next.js",
      roleTitle: "Runtime & Routing Engineer",
      issueNumber,
      issueTitle: "Preserve dynamic route params across edge middleware rewrites",
      issueUrl: `https://github.com/vercel/next.js/issues/${issueNumber}`,
      blastRadiusFiles: [
        "packages/next/src/server/web/spec-extension/rewrite.ts",
        "test/e2e/app-dir/middleware-rewrite/index.test.ts",
      ],
      suggestedTestCommand:
        "npx vitest run test/e2e/app-dir/middleware-rewrite/index.test.ts",
    }),
  });
}

function buildActionRequest(sessionId: string, payload: unknown) {
  return postWorkbenchAction(
    new Request(`http://localhost/api/missions/workbench/${sessionId}/action`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
    { params: Promise.resolve({ id: sessionId }) },
  );
}

describe("Milestone 3: Red -> Green -> Verified Workbench & Mechanical PR Lock", () => {
  let tempDataDir = "";
  let previousDataDir: string | undefined;

  beforeAll(() => {
    previousDataDir = process.env.OPENDESK_DATA_DIR;
    tempDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "opendesk-m3-test-"));
    process.env.OPENDESK_DATA_DIR = tempDataDir;
  });

  afterAll(() => {
    if (previousDataDir === undefined) {
      delete process.env.OPENDESK_DATA_DIR;
    } else {
      process.env.OPENDESK_DATA_DIR = previousDataDir;
    }
    if (tempDataDir) {
      fs.rmSync(tempDataDir, { recursive: true, force: true });
    }
  });

  it("executes the full Red -> Green -> Verified pipeline and enforces the mechanical PR lock", async () => {
    // 1. Start workbench session at Red stage
    const startRes = await startWorkbench(buildStartRequest(9042));
    expect(startRes.status).toBe(200);

    const startPayload = await startRes.json();
    expect(startPayload).toHaveProperty("session");

    const parsedStart = MissionWorkbenchSessionSchema.safeParse(
      startPayload.session,
    );
    expect(parsedStart.success).toBe(true);

    const redSession = startPayload.session;
    expect(redSession.stage).toBe("red");
    expect(redSession.prStatus).toBe("locked");
    expect(redSession.reproConfirmed).toBe(false);
    expect(redSession.gates.lockedTestUntouched).toBe(true);
    expect(redSession.comprehensionQuestions).toHaveLength(2);

    const sessionId: string = redSession.id;
    expect(redSession.runtimeMode).toBe("simulation");
    const openedDashboard = await (await getDashboard()).json();
    expect(openedDashboard.activeMission).toMatchObject({
      deskId: redSession.deskId, issueNumber: 9042, status: "in_progress", stage: "red",
    });

    // 2. Mechanical PR Lock cannot be bypassed while locked
    const earlyExportRes = await buildActionRequest(sessionId, {
      action: "export_pr",
    });
    expect(earlyExportRes.status).toBe(409);
    const earlyExportPayload = await earlyExportRes.json();
    expect(typeof earlyExportPayload.error).toBe("string");
    expect(earlyExportPayload.error.length).toBeGreaterThan(0);

    // 3. Confirm repro -> advances to green with Attempt 1 (failed + stderrExcerpt)
    const reproRes = await buildActionRequest(sessionId, {
      action: "confirm_repro",
    });
    expect(reproRes.status).toBe(200);
    const reproPayload = await reproRes.json();
    expect(
      MissionWorkbenchSessionSchema.safeParse(reproPayload.session).success,
    ).toBe(true);

    const greenSession = reproPayload.session;
    expect(greenSession.reproConfirmed).toBe(true);
    expect(greenSession.stage).toBe("green");
    expect(greenSession.greenAttempts).toHaveLength(1);
    expect(greenSession.greenAttempts[0].attemptNumber).toBe(1);
    expect(greenSession.greenAttempts[0].status).toBe("failed");
    expect(typeof greenSession.greenAttempts[0].stderrExcerpt).toBe("string");
    expect(greenSession.greenAttempts[0].stderrExcerpt.length).toBeGreaterThan(
      0,
    );

    // 4. Run green loop -> Attempt 2 passed, all CI gates true, stage verified, still locked
    const greenLoopRes = await buildActionRequest(sessionId, {
      action: "run_green_loop",
    });
    expect(greenLoopRes.status).toBe(200);
    const greenLoopPayload = await greenLoopRes.json();
    expect(
      MissionWorkbenchSessionSchema.safeParse(greenLoopPayload.session).success,
    ).toBe(true);

    const verifiedSession = greenLoopPayload.session;
    expect(verifiedSession.stage).toBe("verified");
    const progressedDashboard = await (await getDashboard()).json();
    expect(progressedDashboard.activeMission).toMatchObject({
      issueNumber: 9042, stage: "verified", checksPassed: 4,
    });
    expect(verifiedSession.greenAttempts).toHaveLength(2);
    expect(verifiedSession.greenAttempts[1].attemptNumber).toBe(2);
    expect(verifiedSession.greenAttempts[1].status).toBe("passed");
    expect(verifiedSession.gates.linterPassed).toBe(true);
    expect(verifiedSession.gates.existingTestsPassed).toBe(true);
    expect(verifiedSession.gates.acceptanceTestPassed).toBe(true);
    expect(verifiedSession.gates.diffHygienePassed).toBe(true);
    expect(verifiedSession.gates.lockedTestUntouched).toBe(true);
    expect(verifiedSession.gates.comprehensionPassed).toBe(false);
    expect(verifiedSession.prStatus).toBe("locked");

    // PR lock still blocks export_pr before comprehension passes
    const midExportRes = await buildActionRequest(sessionId, {
      action: "export_pr",
    });
    expect(midExportRes.status).toBe(409);

    // 5. Wrong comprehension answer keeps comprehensionPassed: false & prStatus: "locked"
    const [firstQuestion, secondQuestion] =
      verifiedSession.comprehensionQuestions;
    const wrongIndex =
      (firstQuestion.correctIndex + 1) % firstQuestion.options.length;

    const wrongAnswerRes = await buildActionRequest(sessionId, {
      action: "answer_comprehension",
      questionId: firstQuestion.id,
      optionIndex: wrongIndex,
    });
    expect(wrongAnswerRes.status).toBe(200);
    const wrongAnswerPayload = await wrongAnswerRes.json();
    expect(wrongAnswerPayload.session.gates.comprehensionPassed).toBe(false);
    expect(wrongAnswerPayload.session.prStatus).toBe("locked");

    // 6. Answering all comprehension questions with correctIndex unlocks PR
    const correctFirstRes = await buildActionRequest(sessionId, {
      action: "answer_comprehension",
      questionId: firstQuestion.id,
      optionIndex: firstQuestion.correctIndex,
    });
    expect(correctFirstRes.status).toBe(200);
    const correctFirstPayload = await correctFirstRes.json();
    expect(correctFirstPayload.session.gates.comprehensionPassed).toBe(false);
    expect(correctFirstPayload.session.prStatus).toBe("locked");

    const correctSecondRes = await buildActionRequest(sessionId, {
      action: "answer_comprehension",
      questionId: secondQuestion.id,
      optionIndex: secondQuestion.correctIndex,
    });
    expect(correctSecondRes.status).toBe(200);
    const unlockedPayload = await correctSecondRes.json();
    expect(
      MissionWorkbenchSessionSchema.safeParse(unlockedPayload.session).success,
    ).toBe(true);
    expect(unlockedPayload.session.gates.comprehensionPassed).toBe(true);
    expect(unlockedPayload.session.prStatus).toBe("unlocked");

    // 7. Exporting PR once unlocked succeeds and populates receipt fields
    const exportRes = await buildActionRequest(sessionId, {
      action: "export_pr",
    });
    expect(exportRes.status).toBe(200);
    const exportPayload = await exportRes.json();
    expect(
      MissionWorkbenchSessionSchema.safeParse(exportPayload.session).success,
    ).toBe(true);

    const exportedSession = exportPayload.session;
    expect(exportedSession.prStatus).toBe("exported");
    expect(typeof exportedSession.receipt.prUrl).toBe("string");
    expect(exportedSession.receipt.prUrl).toMatch(/^https?:\/\//);
    expect(typeof exportedSession.receipt.exportedAt).toBe("string");
    expect(exportedSession.receipt.exportedAt.length).toBeGreaterThan(0);
    expect(Array.isArray(exportedSession.receipt.commandsPassed)).toBe(true);
    expect(exportedSession.receipt.commandsPassed.length).toBeGreaterThan(0);
  });

  it("returns 404 when applying an action to an unknown session ID", async () => {
    const response = await buildActionRequest("wb-session-does-not-exist", {
      action: "confirm_repro",
    });
    expect(response.status).toBe(404);

    const payload = await response.json();
    expect(typeof payload.error).toBe("string");
    expect(payload.error.length).toBeGreaterThan(0);
  });
});
