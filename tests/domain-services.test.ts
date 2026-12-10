import { describe, expect, it } from "vitest";
import { getProfile } from "@/profile/service/profile-service";
import {
  enrollDesk,
  getCuratedRepos,
  listDesks,
  parseGitHubRepoInput,
  removeDesk,
  scanRepository,
} from "@/desk/service/desk-service";
import { getActiveMission, listMissions } from "@/mission/service/mission-service";

describe("profile service", () => {
  it("returns deterministic 16-week (112-day) activity heatmap", () => {
    const first = getProfile();
    const second = getProfile();
    expect(first.heatmap).toHaveLength(112);
    expect(first).toEqual(second);
    expect(first.verifiedPrCount).toBeGreaterThan(0);
  });
});

describe("desk service", () => {
  it("parses valid GitHub URLs and owner/repo shorthand", () => {
    expect(
      parseGitHubRepoInput("https://github.com/ilyasstrougouty/openDesk.git"),
    ).toEqual({
      owner: "ilyasstrougouty",
      name: "openDesk",
      fullName: "ilyasstrougouty/openDesk",
      url: "https://github.com/ilyasstrougouty/openDesk",
    });

    expect(parseGitHubRepoInput("openai/codex/")).toEqual({
      owner: "openai",
      name: "codex",
      fullName: "openai/codex",
      url: "https://github.com/openai/codex",
    });
  });

  it("rejects invalid repository inputs", () => {
    expect(() => parseGitHubRepoInput("not-a-repo")).toThrow();
    expect(() => parseGitHubRepoInput("https://gitlab.com/foo/bar")).toThrow();
  });

  it("returns curated repositories immediately when scanned", async () => {
    const curated = getCuratedRepos();
    expect(curated.length).toBeGreaterThanOrEqual(4);

    const scanned = await scanRepository("https://github.com/openai/codex");
    expect(scanned.fullName).toBe("openai/codex");
    expect(scanned.roles.length).toBeGreaterThan(0);
  });

  it("enrolls and removes a Desk cleanly without duplicating", () => {
    const initialCount = listDesks().length;
    const enrolled = enrollDesk({
      repoFullName: "vercel/next.js",
      repoUrl: "https://github.com/vercel/next.js",
      roleTitle: "Frontend Engineer",
      roleSlug: "frontend-engineer",
      accent: "sky",
      orientationSummary: "Next.js App Router and React runtime.",
      territoryPaths: ["packages/next/src/client/"],
      houseRules: ["Run pnpm test before pushing"],
    });

    expect(listDesks().length).toBe(initialCount + 1);

    // Enrolling same repo+role again should be idempotent
    const duplicate = enrollDesk({
      repoFullName: "vercel/next.js",
      repoUrl: "https://github.com/vercel/next.js",
      roleTitle: "Frontend Engineer",
      roleSlug: "frontend-engineer",
      accent: "sky",
      orientationSummary: "Next.js App Router and React runtime.",
      territoryPaths: ["packages/next/src/client/"],
      houseRules: ["Run pnpm test before pushing"],
    });
    expect(duplicate.id).toBe(enrolled.id);
    expect(listDesks().length).toBe(initialCount + 1);

    // Clean up
    expect(removeDesk(enrolled.id)).toBe(true);
    expect(listDesks().length).toBe(initialCount);
  });
});

describe("mission service", () => {
  it("provides an active in-progress mission and completed history", () => {
    const active = getActiveMission();
    expect(active).toBeDefined();
    expect(active?.status).toBe("in_progress");
    expect(active?.stage).toBe("green");

    const all = listMissions();
    expect(all.some((m) => m.status === "completed")).toBe(true);
  });
});
