import { describe, expect, it, vi } from "vitest";

import { GET as getDashboard } from "@/app/api/dashboard/route";
import {
  DELETE as deleteDesk,
  GET as getDesks,
  POST as postDesk,
} from "@/app/api/desks/route";
import { POST as postRepoScan } from "@/app/api/repos/scan/route";

describe("API Route Handlers", () => {
  it("GET /api/dashboard returns 200 with full dashboard payload", async () => {
    const response = await getDashboard();
    expect(response.status).toBe(200);

    const payload = await response.json();
    expect(payload).toHaveProperty("profile");
    expect(payload).toHaveProperty("desks");
    expect(payload).toHaveProperty("activeMission");
    expect(payload).toHaveProperty("missions");
    expect(payload).toHaveProperty("curatedRepos");

    expect(payload.desks).toEqual([]);
    expect(payload.missions).toEqual([]);
    expect(payload.activeMission).toBeNull();
    expect(Array.isArray(payload.curatedRepos)).toBe(true);
    expect(payload.profile.heatmap).toHaveLength(112);
  });

  it("POST /api/repos/scan scans valid curated repo and rejects invalid input", async () => {
    const validReq = new Request("http://localhost/api/repos/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ repoInput: "openai/codex" }),
    });
    const offline = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("offline"));
    const validRes = await postRepoScan(validReq).finally(() => offline.mockRestore());
    expect(validRes.status).toBe(200);

    const validJson = await validRes.json();
    expect(validJson.repo).toBeDefined();
    expect(validJson.repo.fullName).toBe("openai/codex");
    expect(Array.isArray(validJson.repo.roles)).toBe(true);
    expect(validJson.repo.roles.length).toBeGreaterThan(0);

    const invalidReq = new Request("http://localhost/api/repos/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ repoInput: "not-a-repo" }),
    });
    const invalidRes = await postRepoScan(invalidReq);
    expect(invalidRes.status).toBe(400);

    const invalidJson = await invalidRes.json();
    expect(typeof invalidJson.error).toBe("string");
    expect(invalidJson.error.length).toBeGreaterThan(0);
  });

  it.each(["vercel/next.js", "supabase/supabase", "tailwindlabs/tailwindcss"])(
    "offers roles offline for the landing example %s",
    async (repoInput) => {
      const fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("offline"));
      try {
        const response = await postRepoScan(new Request("http://localhost/api/repos/scan", {
          method: "POST", body: JSON.stringify({ repoInput }),
        }));
        expect(response.status).toBe(200);
        const { repo } = await response.json();
        expect(repo.scanSource).toBe("curated");
        expect(repo.roles.length).toBeGreaterThan(0);
        expect(fetchSpy).toHaveBeenCalled();
      } finally {
        fetchSpy.mockRestore();
      }
    },
  );

  it.each([[404, 404], [403, 503], [500, 503]])(
    "reports a GitHub lookup failure (%i) as HTTP %i",
    async (githubStatus, expectedStatus) => {
      const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: githubStatus }));
      try {
        const response = await postRepoScan(new Request("http://localhost/api/repos/scan", {
          method: "POST", body: JSON.stringify({ repoInput: "example/unavailable" }),
        }));
        expect(response.status).toBe(expectedStatus);
        expect(await response.json()).toHaveProperty("error");
      } finally {
        fetchSpy.mockRestore();
      }
    },
  );

  it("POST /api/desks enrolls idempotently and DELETE /api/desks validates and removes", async () => {
    const initialRes = await getDesks();
    expect(initialRes.status).toBe(200);
    const initialJson = await initialRes.json();
    const initialCount = initialJson.desks.length;

    const enrollPayload = {
      repoFullName: "openai/codex",
      repoUrl: "https://github.com/openai/codex",
      roleTitle: "Systems & Sandbox",
      roleSlug: "systems-sandbox",
      accent: "amber",
      orientationSummary:
        "Sandboxed execution policies live under codex-rs/core/src/seatbelt.rs.",
      territoryPaths: ["codex-rs/linux-sandbox/", "codex-rs/core/src/seatbelt.rs"],
      houseRules: ["Run cargo test --workspace before submitting."],
    };

    const createReq = new Request("http://localhost/api/desks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(enrollPayload),
    });
    const createRes = await postDesk(createReq);
    expect([200, 201]).toContain(createRes.status);
    const createJson = await createRes.json();
    expect(createJson.desk).toBeDefined();
    expect(createJson.desk.repoFullName).toBe("openai/codex");
    expect(createJson.desk.roleSlug).toBe("systems-sandbox");
    expect(createJson.desks).toHaveLength(initialCount + 1);

    const dupReq = new Request("http://localhost/api/desks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(enrollPayload),
    });
    const dupRes = await postDesk(dupReq);
    expect(dupRes.status).toBe(200);
    const dupJson = await dupRes.json();
    expect(dupJson.desk.id).toBe(createJson.desk.id);
    expect(dupJson.desks).toHaveLength(initialCount + 1);

    const missingIdRes = await deleteDesk(
      new Request("http://localhost/api/desks", { method: "DELETE" }),
    );
    expect(missingIdRes.status).toBe(400);
    const missingIdJson = await missingIdRes.json();
    expect(typeof missingIdJson.error).toBe("string");

    const notFoundRes = await deleteDesk(
      new Request("http://localhost/api/desks?id=desk-does-not-exist", {
        method: "DELETE",
      }),
    );
    expect(notFoundRes.status).toBe(404);
    const notFoundJson = await notFoundRes.json();
    expect(typeof notFoundJson.error).toBe("string");

    const deleteRes = await deleteDesk(
      new Request(
        `http://localhost/api/desks?id=${encodeURIComponent(createJson.desk.id)}`,
        { method: "DELETE" },
      ),
    );
    expect(deleteRes.status).toBe(200);
    const deleteJson = await deleteRes.json();
    expect(deleteJson.removedId).toBe(createJson.desk.id);
    expect(deleteJson.desks).toHaveLength(initialCount);
  });
});
