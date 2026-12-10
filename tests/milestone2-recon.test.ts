import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { GET as getDeskRecon } from "@/app/api/desks/[id]/recon/route";
import { listDesks } from "@/desk/service/desk-service";
import { resolveSandboxPath } from "@/harness/runtime/sandbox";
import { runDeskScout } from "@/harness/service/scout-service";
import { DeskReconSchema } from "@/harness/types";

describe("Milestone 2: Sandbox path resolution", () => {
  it("returns a deterministic path inside os.tmpdir()/opendesk-sandboxes/", () => {
    const expectedRoot = path.resolve(os.tmpdir(), "opendesk-sandboxes");

    const first = resolveSandboxPath("vercel/next.js");
    const second = resolveSandboxPath("vercel/next.js");

    expect(first).toBe(second);
    expect(path.dirname(first)).toBe(expectedRoot);

    const relative = path.relative(expectedRoot, first);
    expect(relative.length).toBeGreaterThan(0);
    expect(relative.startsWith("..")).toBe(false);
    expect(path.isAbsolute(relative)).toBe(false);
  });

  it("rejects path traversal, backslashes, and malformed single-segment inputs", () => {
    const invalidInputs = [
      "../etc/passwd",
      "owner/../../evil",
      "owner\\repo",
      "justone",
    ];

    for (const invalidInput of invalidInputs) {
      expect(() => resolveSandboxPath(invalidInput)).toThrow();
    }
  });
});

describe("Milestone 2: Desk Scout recon service", () => {
  it("runs on a seeded Desk from listDesks() and returns a valid scoped DeskRecon", async () => {
    const desks = listDesks();
    expect(desks.length).toBeGreaterThan(0);

    const seededDesk = desks[0];
    const recon = await runDeskScout(seededDesk);

    expect(DeskReconSchema.safeParse(recon).success).toBe(true);
    expect(recon.deskId).toBe(seededDesk.id);

    expect(typeof recon.orientationSummary).toBe("string");
    expect(recon.orientationSummary.trim().length).toBeGreaterThan(0);

    expect(Array.isArray(recon.houseRules)).toBe(true);
    expect(recon.houseRules.length).toBeGreaterThan(0);
    for (const rule of recon.houseRules) {
      expect(rule.trim().length).toBeGreaterThan(0);
    }

    expect(Array.isArray(recon.codebaseMap)).toBe(true);
    expect(recon.codebaseMap.some((node) => node.inRoleTerritory === true)).toBe(
      true,
    );

    expect(Array.isArray(recon.issues)).toBe(true);
    expect(recon.issues.length).toBeGreaterThanOrEqual(3);
    expect(recon.issues.length).toBeLessThanOrEqual(5);

    for (const issue of recon.issues) {
      expect(issue.deepDiveFiles.length).toBeGreaterThanOrEqual(1);
      expect(typeof issue.suggestedTestCommand).toBe("string");
      expect(issue.suggestedTestCommand.trim().length).toBeGreaterThan(0);
    }
  }, 15000);
});

describe("Milestone 2: GET /api/desks/[id]/recon", () => {
  it("returns 200 with { recon } for valid seeded Desk ID desk-opendesk-ai-engineer", async () => {
    const response = await getDeskRecon(
      new Request("http://localhost/api/desks/desk-opendesk-ai-engineer/recon"),
      { params: Promise.resolve({ id: "desk-opendesk-ai-engineer" }) },
    );

    expect(response.status).toBe(200);
    const payload = await response.json();
    expect(payload).toHaveProperty("recon");
    expect(payload.recon.deskId).toBe("desk-opendesk-ai-engineer");
    expect(DeskReconSchema.safeParse(payload.recon).success).toBe(true);
  }, 15000);

  it("returns 404 with { error } for non-existent Desk ID desk-does-not-exist", async () => {
    const response = await getDeskRecon(
      new Request("http://localhost/api/desks/desk-does-not-exist/recon"),
      { params: Promise.resolve({ id: "desk-does-not-exist" }) },
    );

    expect(response.status).toBe(404);
    const payload = await response.json();
    expect(typeof payload.error).toBe("string");
    expect(payload.error.length).toBeGreaterThan(0);
  });
});
