import { afterEach, describe, expect, it, vi } from "vitest";
import { scanRepository } from "@/desk/service/desk-service";

function mockRepository(
  name: string,
  folders: Record<string, string[]>,
  issues: Array<{ number: number; title: string; pull_request?: object }>,
) {
  const fullName = name.includes("/") ? name : `example/${name}`;
  const base = `https://api.github.com/repos/${fullName}`;
  vi.stubGlobal("fetch", async (url: string) => {
    if (url === base) return Response.json({ full_name: fullName, language: "TypeScript" });
    if (url.startsWith(base + "/issues?")) return Response.json(issues);
    const prefix = base + "/contents";
    const entries = folders[url.slice(prefix.length)];
    if (!url.startsWith(prefix) || !entries) return new Response(null, { status: 404 });
    return Response.json(entries.map(path => ({
      name: path.replace(/\/$/, ""), type: path.endsWith("/") ? "dir" : "file",
    })));
  });
}

describe("repository-specific role discovery", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("distinguishes two TypeScript repositories by their actual components and issues", async () => {
    mockRepository("console", { "": ["src/", "docs/"], "/src": ["cli/"] }, [
      { number: 12, title: "CLI help hides available commands" },
      { number: 13, title: "CLI help patch", pull_request: {} },
    ]);
    const cli = await scanRepository("example/console");
    expect(cli.roles.map(role => role.title)).toEqual(["CLI Engineering", "Documentation"]);
    expect(cli.roles[0]).toMatchObject({ territoryPaths: ["src/cli/"], issueCount: 1 });
    expect(cli.roles[0].summary).toContain("#12");
    expect(cli.roles[0].summary).not.toContain("#13");

    mockRepository("polyglot", { "": ["packages/"], "/packages": ["compiler/", "formatter/"] }, []);
    const compiler = await scanRepository("example/polyglot");
    expect(compiler.roles.map(role => role.title)).toEqual(["Compiler Engineering", "Formatter Contributor"]);
    expect(compiler.roles.flatMap(role => role.territoryPaths)).toEqual(["packages/compiler/", "packages/formatter/"]);
    expect(compiler.roles.every(role => role.issueCount === 0)).toBe(true);
  });

  it("scans live sample repositories and ranks recognized areas ahead of unmatched support folders", async () => {
    mockRepository("supabase/supabase", { "": ["config/", "m4/", "sig/", "docs/", "tests/", "src/"] }, []);
    const result = await scanRepository("supabase/supabase");
    expect(result.scanSource).toBe("github");
    expect(result.roles.slice(0, 3).map(role => role.title).sort())
      .toEqual(["Documentation", "Supabase Contributor", "Test Engineering"]);
    expect(result.roles.flatMap(role => role.territoryPaths)).not.toContain("apps/studio/");
  });

  it("uses the files available in a flat repository and handles empty repositories", async () => {
    mockRepository("utility", { "": ["format.ts", "README.md"] }, []);
    const flat = await scanRepository("example/utility");
    expect(flat.roles.flatMap(role => role.territoryPaths).sort()).toEqual(["README.md", "format.ts"]);
    mockRepository("empty", {}, []);
    const empty = await scanRepository("example/empty");
    expect(empty.roles).toEqual([]);
    expect(empty.scanSource).toBe("github");
  });
});
