import os from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

import { GET as getDeskRecon } from "@/app/api/desks/[id]/recon/route";
import { enrollDesk, getCuratedRepos } from "@/desk/service/desk-service";
import * as github from "@/github/service/github-service";
import { resolveSandboxPath } from "@/harness/runtime/sandbox";
import { runDeskScout } from "@/harness/service/scout-service";
import { DeskReconResponseSchema, DeskReconSchema } from "@/harness/types";

function enrollFixtureDesk() {
  const repo = getCuratedRepos().find((entry) => entry.fullName === "huggingface/transformers")!;
  const role = repo.roles[0];
  return enrollDesk({
    repoFullName: repo.fullName,
    repoUrl: repo.url,
    roleTitle: role.title,
    roleSlug: role.slug,
    accent: role.accent,
    orientationSummary: repo.orientationSummary,
    territoryPaths: role.territoryPaths,
    houseRules: repo.houseRules,
  });
}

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
  it("prioritizes observed role directories without assigning unrelated folders to the issue", async () => {
    const desk = enrollFixtureDesk();
    const snapshot = vi.spyOn(github, "fetchRepoSnapshot").mockResolvedValue({
      owner: "huggingface", name: "transformers", fullName: desk.repoFullName, url: desk.repoUrl,
      language: "Python", stars: "0", description: "Transformers", defaultBranch: "main",
      source: "live_github", workflowFiles: [],
      topLevelDirs: [".github", "a", "b", "c", "d", "e", "f", "g", "src", "tests"],
      openIssues: [
        ...Array.from({ length: 5 }, (_, index) => ({
          number: index + 1, title: "Update release notes", url: desk.repoUrl + "/issues/" + (index + 1),
          labels: [], summary: "Release tracking", updatedAt: "2026-01-01",
        })),
        {
          number: 42, title: "Check model output", url: desk.repoUrl + "/issues/42",
          labels: [], summary: "Check model output", updatedAt: "2026-01-01",
        },
      ],
    });
    try {
      const recon = await runDeskScout({ ...desk, roleTitle: "Machine Learning", territoryPaths: ["src/models/", "tests/models/"] });
      expect(recon.issues[0]).toMatchObject({ issueNumber: 42, roleMatch: true });
      expect(recon.issues[1].roleMatch).toBe(false);
      expect(recon.codebaseMap.slice(0, 2).map((node) => node.path)).toEqual(["src/", "tests/"]);
      expect(recon.issues[0].highlightedDirPaths).toEqual(["src/", "tests/"]);
      expect(recon.issues[0].labels).toEqual([]);
      const unmatched = await runDeskScout({ ...desk, territoryPaths: ["absent/"] });
      expect(unmatched.codebaseMap.some((node) => node.inRoleTerritory)).toBe(false);
      expect(unmatched.issues[0].highlightedDirPaths).not.toContain(".github/");
    } finally {
      snapshot.mockRestore();
    }
  });

  it("returns scoped recon for an enrolled desk", async () => {
    const desk = enrollFixtureDesk();
    const recon = await runDeskScout(desk);

    expect(DeskReconSchema.safeParse(recon).success).toBe(true);
    expect(recon.deskId).toBe(desk.id);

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
    expect(recon.issues.length).toBeGreaterThan(0);
    expect(recon.issues.length).toBeLessThanOrEqual(5);

    for (const issue of recon.issues) {
      expect(issue.deepDiveFiles.length).toBeGreaterThanOrEqual(1);
      expect(typeof issue.suggestedTestCommand).toBe("string");
      expect(issue.suggestedTestCommand.trim().length).toBeGreaterThan(0);
    }
  }, 15000);
});

describe("Milestone 2: GET /api/desks/[id]/recon", () => {
  it("returns the Desk View response envelope for an enrolled Transformers desk", async () => {
    const desk = enrollFixtureDesk();
    const response = await getDeskRecon(
      new Request(`http://localhost/api/desks/${desk.id}/recon`),
      { params: Promise.resolve({ id: desk.id }) },
    );

    expect(response.status).toBe(200);
    const { recon } = DeskReconResponseSchema.parse(await response.json());
    expect(recon.deskId).toBe(desk.id);
    expect(recon.repoFullName).toBe("huggingface/transformers");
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
