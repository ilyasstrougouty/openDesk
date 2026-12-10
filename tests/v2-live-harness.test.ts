import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { GET as getHarnessStatus } from "@/app/api/harness/status/route";
import { POST as postWorkbenchAction } from "@/app/api/missions/workbench/[id]/action/route";
import { POST as startWorkbench } from "@/app/api/missions/workbench/route";
import { enrollDesk, listDesks } from "@/desk/service/desk-service";
import {
  HarnessRuntimeInfoSchema,
  MissionWorkbenchSessionSchema,
  type MissionWorkbenchSession,
} from "@/mission/types";
import { getProfile } from "@/profile/service/profile-service";

function buildStartRequest(issueNumber = 9104): Request {
  return new Request("http://localhost/api/missions/workbench", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      deskId: "desk-opendesk-v2-live-harness",
      repoFullName: "vercel/next.js",
      repoUrl: "https://github.com/vercel/next.js",
      roleTitle: "Runtime & Routing Engineer",
      issueNumber,
      issueTitle: "Handle empty boundary params during edge rewrite dispatch",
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

function buildActionRequest(sessionId: string, payload: unknown): Promise<Response> {
  return postWorkbenchAction(
    new Request(`http://localhost/api/missions/workbench/${sessionId}/action`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
    { params: Promise.resolve({ id: sessionId }) },
  );
}

describe("OpenDesk v2 Live Harness & Persistence Verification", () => {
  let tempDataDir = "";
  let previousDataDir: string | undefined;

  beforeEach(() => {
    previousDataDir = process.env.OPENDESK_DATA_DIR;
    tempDataDir = fs.mkdtempSync(
      path.join(os.tmpdir(), "opendesk-v2-live-harness-"),
    );
    process.env.OPENDESK_DATA_DIR = tempDataDir;
  });

  afterEach(() => {
    if (previousDataDir === undefined) {
      delete process.env.OPENDESK_DATA_DIR;
    } else {
      process.env.OPENDESK_DATA_DIR = previousDataDir;
    }
    if (tempDataDir) {
      fs.rmSync(tempDataDir, { recursive: true, force: true });
      tempDataDir = "";
    }
  });

  it("GET /api/harness/status returns 200 with valid HarnessRuntimeInfo", async () => {
    const response = await getHarnessStatus();
    expect(response.status).toBe(200);

    const payload = await response.json();
    expect(payload).toHaveProperty("runtime");

    const parsed = HarnessRuntimeInfoSchema.safeParse(payload.runtime);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    expect(["live", "simulation"]).toContain(parsed.data.mode);
    expect(typeof parsed.data.sandboxRoot).toBe("string");
    expect(parsed.data.sandboxRoot.length).toBeGreaterThan(0);
    expect(typeof parsed.data.codexAvailable).toBe("boolean");
    expect(typeof parsed.data.liveCodexEnabled).toBe("boolean");
    expect(typeof parsed.data.githubTokenConfigured).toBe("boolean");
  });

  it("persists enrolled desks to desks.json in OPENDESK_DATA_DIR and reads them back via listDesks()", () => {
    const desksFilePath = path.join(tempDataDir, "desks.json");
    expect(fs.existsSync(desksFilePath)).toBe(false);

    const enrolled = enrollDesk({
      repoFullName: "facebook/react",
      repoUrl: "https://github.com/facebook/react",
      roleTitle: "Frontend Engineer",
      roleSlug: "frontend-engineer",
      accent: "sky",
      orientationSummary: "React reconciler and DOM fiber runtime.",
      territoryPaths: ["packages/react-dom/", "packages/react-reconciler/"],
      houseRules: ["Run targeted Jest unit tests before opening a PR."],
    });

    expect(fs.existsSync(desksFilePath)).toBe(true);

    const rawOnDisk = JSON.parse(fs.readFileSync(desksFilePath, "utf8")) as Array<{
      id: string;
      repoFullName: string;
    }>;
    expect(rawOnDisk.some((desk) => desk.id === enrolled.id)).toBe(true);

    const listed = listDesks();
    const match = listed.find((desk) => desk.id === enrolled.id);
    expect(match).toBeDefined();
    expect(match?.repoFullName).toBe("facebook/react");
    expect(match?.roleTitle).toBe("Frontend Engineer");
    expect(match?.roleSlug).toBe("frontend-engineer");
  });

  it("enforces Guided Learning Mode and rejects guided patches touching session.lockedTestFile", async () => {
    const startRes = await startWorkbench(buildStartRequest(9104));
    expect(startRes.status).toBe(200);
    const startPayload = (await startRes.json()) as {
      session: MissionWorkbenchSession;
    };
    const sessionId = startPayload.session.id;
    const lockedTestFile = startPayload.session.lockedTestFile;

    const reproRes = await buildActionRequest(sessionId, {
      action: "confirm_repro",
    });
    expect(reproRes.status).toBe(200);

    const modeRes = await buildActionRequest(sessionId, {
      action: "set_green_mode",
      mode: "guided",
    });
    expect(modeRes.status).toBe(200);
    const modePayload = (await modeRes.json()) as {
      session: MissionWorkbenchSession;
    };
    expect(modePayload.session.greenMode).toBe("guided");

    const tamperedPatch = [
      `diff --git a/${lockedTestFile} b/${lockedTestFile}`,
      `--- a/${lockedTestFile}`,
      `+++ b/${lockedTestFile}`,
      `@@ -1,3 +1,3 @@`,
      `-expect(result.ok).toBe(true);`,
      `+expect(result.ok).toBe(false);`,
    ].join("\n");

    const tamperedRes = await buildActionRequest(sessionId, {
      action: "submit_guided_patch",
      patch: tamperedPatch,
    });
    expect(tamperedRes.status).toBe(409);
    const tamperedPayload = (await tamperedRes.json()) as { error?: unknown };
    expect(typeof tamperedPayload.error).toBe("string");
    expect((tamperedPayload.error as string).length).toBeGreaterThan(0);

    const validPatch = [
      `diff --git a/packages/next/src/server/web/spec-extension/rewrite.ts b/packages/next/src/server/web/spec-extension/rewrite.ts`,
      `--- a/packages/next/src/server/web/spec-extension/rewrite.ts`,
      `+++ b/packages/next/src/server/web/spec-extension/rewrite.ts`,
      `@@ -10,4 +10,7 @@ export function resolveRewriteBoundary(params: string[]) {`,
      `+  if (params.length === 0) {`,
      `+    return { ok: true, normalizedCount: 0, reason: "handled_empty_boundary" };`,
      `+  }`,
      `   return { ok: false, normalizedCount: params.length, reason: "unhandled" };`,
      ` }`,
    ].join("\n");

    const validRes = await buildActionRequest(sessionId, {
      action: "submit_guided_patch",
      patch: validPatch,
    });
    expect(validRes.status).toBe(200);
    const validPayload = (await validRes.json()) as {
      session: MissionWorkbenchSession;
    };
    expect(
      MissionWorkbenchSessionSchema.safeParse(validPayload.session).success,
    ).toBe(true);
    expect(validPayload.session.stage).toBe("verified");
    expect(validPayload.session.gates.lockedTestUntouched).toBe(true);
  });

  it("syncs profile.json and increments verifiedPrCount upon PR export with quick_pull=1", async () => {
    const beforeCount = getProfile().verifiedPrCount;

    const startRes = await startWorkbench(buildStartRequest(9105));
    expect(startRes.status).toBe(200);
    const startPayload = (await startRes.json()) as {
      session: MissionWorkbenchSession;
    };
    const sessionId = startPayload.session.id;

    const reproRes = await buildActionRequest(sessionId, {
      action: "confirm_repro",
    });
    expect(reproRes.status).toBe(200);

    const greenRes = await buildActionRequest(sessionId, {
      action: "run_green_loop",
    });
    expect(greenRes.status).toBe(200);
    const greenPayload = (await greenRes.json()) as {
      session: MissionWorkbenchSession;
    };
    const [q1, q2] = greenPayload.session.comprehensionQuestions;

    const ans1Res = await buildActionRequest(sessionId, {
      action: "answer_comprehension",
      questionId: q1.id,
      optionIndex: q1.correctIndex,
    });
    expect(ans1Res.status).toBe(200);

    const ans2Res = await buildActionRequest(sessionId, {
      action: "answer_comprehension",
      questionId: q2.id,
      optionIndex: q2.correctIndex,
    });
    expect(ans2Res.status).toBe(200);

    const exportRes = await buildActionRequest(sessionId, {
      action: "export_pr",
    });
    expect(exportRes.status).toBe(200);
    const exportPayload = (await exportRes.json()) as {
      session: MissionWorkbenchSession;
    };
    expect(
      MissionWorkbenchSessionSchema.safeParse(exportPayload.session).success,
    ).toBe(true);
    expect(exportPayload.session.prStatus).toBe("exported");
    expect(exportPayload.session.receipt.prUrl).toContain("quick_pull=1");

    const afterProfile = getProfile();
    expect(afterProfile.verifiedPrCount).toBe(beforeCount + 1);
    expect(fs.existsSync(path.join(tempDataDir, "profile.json"))).toBe(true);
  });
});
