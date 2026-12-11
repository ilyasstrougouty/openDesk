import { scoreRoleIssue } from "@/desk/service/role-discovery";
import type { Desk } from "@/desk/types";
import { fetchRepoSnapshot } from "@/github/service/github-service";
import type { GitHubIssue, GitHubRepoSnapshot } from "@/github/types";
import {
  DeskReconSchema,
  type CodebaseNode,
  type DeskRecon,
  type ScopedIssueCard,
  type SectionDeepDiveFile,
} from "@/harness/types";

interface DirectoryMetadata {
  label: string;
  summary: string;
}

const KNOWN_DIR_METADATA: Record<string, DirectoryMetadata> = {
  src: {
    label: "Core Source",
    summary: "Primary application modules, domain services, and runtime logic.",
  },
  packages: {
    label: "Workspace Packages",
    summary: "Monorepo packages housing core runtime, client router, and shared libraries.",
  },
  "codex-rs": {
    label: "Rust Core & Sandbox",
    summary: "Multi-crate Rust execution engine, TUI, MCP server, and OS sandbox policies.",
  },
  "codex-cli": {
    label: "CLI Wrapper",
    summary: "Command-line entrypoint, argument parsing, and packaging scripts.",
  },
  turbopack: {
    label: "Turbopack Engine",
    summary: "Incremental bundler and graph compilation crates for fast dev/build loops.",
  },
  tests: {
    label: "Test Suite",
    summary: "Unit, integration, and regression tests verifying contributor changes.",
  },
  test: {
    label: "Test Fixtures",
    summary: "End-to-end, development, and unit test harnesses guarding regressions.",
  },
  docs: {
    label: "Documentation",
    summary: "Architecture guides, design specs, contributor manuals, and execution plans.",
  },
  scripts: {
    label: "Verification Scripts",
    summary: "Automation, architecture linters, and release/CI helper utilities.",
  },
  utils: {
    label: "Repo Utilities",
    summary: "Consistency checkers, code quality scripts, and maintainer tooling.",
  },
  examples: {
    label: "Examples",
    summary: "Reference usage scripts, sample pipelines, and runnable demos.",
  },
  ".github": {
    label: "CI & Workflows",
    summary: "GitHub Actions pipelines, issue templates, and automated merge gates.",
  },
};

function parseRepoOwnerAndName(repoFullName: string): { owner: string; name: string } {
  const parts = repoFullName.trim().split("/").filter(Boolean);
  if (parts.length >= 2) {
    return { owner: parts[0], name: parts[1] };
  }
  return { owner: "opendesk", name: parts[0] || "repository" };
}

function normalizeDirPath(dir: string): string {
  const cleaned = dir.trim().replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
  return `${cleaned}/`;
}

function toDisplayLabel(dirName: string): string {
  if (dirName === ".github") return "CI & Workflows";
  return dirName
    .replace(/^\.+/, "")
    .split(/[-_]/g)
    .filter(Boolean)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(" ");
}

function buildCodebaseMap(
  snapshot: GitHubRepoSnapshot,
  desk: Desk,
): CodebaseNode[] {
  const territoryRoots = new Set(
    desk.territoryPaths.map((path) => normalizeDirPath(path).split("/")[0].toLowerCase()),
  );
  const directories = Array.from(new Set(snapshot.topLevelDirs.map((dir) => normalizeDirPath(dir).slice(0, -1))))
    .filter(Boolean);
  const inTerritory = (dir: string) => territoryRoots.has(dir.toLowerCase());
  const ordered = [
    ...directories.filter(inTerritory),
    ...directories.filter((dir) => !inTerritory(dir)),
  ];
  const capped = ordered.slice(0, 8);
  const nodes: CodebaseNode[] = capped.map((dirName) => {
    const lower = dirName.toLowerCase();
    const known = KNOWN_DIR_METADATA[lower];
    const dirPath = normalizeDirPath(dirName);
    const slug = lower.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "root";

    return {
      id: `node-${slug}`,
      path: dirPath,
      label: known?.label ?? toDisplayLabel(dirName),
      summary:
        known?.summary ??
        `Top-level ${dirName} module scanned from ${snapshot.fullName}.`,
      inRoleTerritory: inTerritory(dirName),
    };
  });

  return nodes;
}

function buildOrientationSummary(
  snapshot: GitHubRepoSnapshot,
  desk: Desk,
): string {
  const description = snapshot.description.trim().replace(/\.+$/, "");
  const territoryPreview =
    desk.territoryPaths.length > 0
      ? desk.territoryPaths.slice(0, 3).join(", ")
      : "core repository modules";
  const branchNote = `${snapshot.language} codebase on \`${snapshot.defaultBranch}\` (${snapshot.stars} stars)`;

  return `${description}. This ${branchNote} scopes your ${desk.roleTitle} desk to ${territoryPreview}. Start each mission with a failing Red test before implementing a minimal Green fix.`;
}

function buildHouseRules(
  snapshot: GitHubRepoSnapshot,
  desk: Desk,
): string[] {
  const rules: string[] = [];
  const seenNormalized = new Set<string>();

  const addRule = (rule: string): void => {
    const trimmed = rule.trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (seenNormalized.has(key)) return;
    seenNormalized.add(key);
    rules.push(trimmed);
  };

  for (const rule of desk.houseRules) {
    addRule(rule);
  }

  if (snapshot.workflowFiles.length > 0) {
    const topWorkflows = snapshot.workflowFiles.slice(0, 3).join(", ");
    addRule(
      `Match detected GitHub Actions gates under \`.github/workflows/\` (${topWorkflows}) locally before opening a PR.`,
    );
  }

  const joined = rules.join(" ").toLowerCase();
  if (!joined.includes("conventional commit")) {
    addRule(
      "Use Conventional Commits (e.g., `fix(scope): ...` or `test(scope): ...`) with small, reviewable diffs.",
    );
  }

  if (!joined.includes("test") && !joined.includes("verify")) {
    addRule(
      "Run the repository's local test and lint verification commands until all checks pass cleanly.",
    );
  }

  return rules.slice(0, 6);
}

function inferDifficulty(issue: GitHubIssue): "Easy" | "Medium" | "Hard" {
  const haystack = `${issue.labels.join(" ")} ${issue.title}`.toLowerCase();
  if (
    /\b(good first issue|easy|beginner|docs|documentation|typo|dx|snapshot)\b/.test(
      haystack,
    )
  ) {
    return "Easy";
  }
  if (
    /\b(hard|security|sandbox|kernel|concurrency|flashattention|landlock|architecture|breaking)\b/.test(
      haystack,
    )
  ) {
    return "Hard";
  }
  return "Medium";
}

function extensionForLanguage(language: string): string {
  const lower = language.toLowerCase();
  if (lower === "python") return "py";
  if (lower === "rust") return "rs";
  if (lower === "go") return "go";
  if (lower === "javascript") return "js";
  return "ts";
}

function slugifyKeyword(title: string): string {
  const stopWords = new Set([
    "the",
    "and",
    "for",
    "with",
    "from",
    "when",
    "that",
    "this",
    "into",
    "should",
    "does",
    "not",
    "add",
    "fix",
  ]);
  const words = title
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .split(/\s+/)
    .filter((word) => word.length >= 3 && !stopWords.has(word));

  const picked = words.slice(0, 2).join("-");
  return picked || "handler";
}

function buildBlastRadiusAndDeepDive(
  issue: GitHubIssue,
  desk: Desk,
  snapshot: GitHubRepoSnapshot,
  codebaseMap: CodebaseNode[],
): {
  blastRadiusFiles: string[];
  highlightedDirPaths: string[];
  deepDiveFiles: SectionDeepDiveFile[];
  suggestedTestCommand: string;
} {
  const ext = extensionForLanguage(snapshot.language);
  const keyword = slugifyKeyword(issue.title);
  const territoryBases =
    desk.territoryPaths.length > 0
      ? desk.territoryPaths
      : codebaseMap.filter((n) => n.inRoleTerritory).map((n) => n.path);

  const primaryTerritory = (territoryBases[0] ?? "src/").replace(/\\/g, "/");
  const secondaryTerritory = (territoryBases[1] ?? primaryTerritory).replace(/\\/g, "/");

  const toFileInTerritory = (base: string, stem: string, fileExt: string): string => {
    const trimmed = base.replace(/^\/+/, "");
    if (/\.[a-z0-9]+$/i.test(trimmed)) {
      return trimmed;
    }
    const dir = trimmed.endsWith("/") ? trimmed : `${trimmed}/`;
    return `${dir}${stem}.${fileExt}`;
  };

  const primaryFile = toFileInTerritory(primaryTerritory, keyword, ext);
  const helperStem = ext === "py" ? `${keyword.replace(/-/g, "_")}_utils` : `${keyword}-validator`;
  const secondaryFile = toFileInTerritory(secondaryTerritory, helperStem, ext);

  const testRootNode = codebaseMap.find((node) =>
    ["tests/", "test/"].includes(node.path.toLowerCase()),
  );
  const testBase = testRootNode?.path ?? "tests/";
  const testFile =
    ext === "py"
      ? `${testBase}test_${keyword.replace(/-/g, "_")}.py`
      : ext === "rs"
        ? `${primaryTerritory.replace(/\/$/, "")}/tests/${keyword.replace(/-/g, "_")}_test.rs`
        : `${testBase}${keyword}.test.${ext}`;

  const uniqueFiles = Array.from(new Set([primaryFile, secondaryFile, testFile])).slice(0, 4);

  const mapPaths = new Map(codebaseMap.map((node) => [node.path.toLowerCase(), node.path]));
  const highlighted = new Set<string>();

  for (const filePath of uniqueFiles) {
    const topDir = `${filePath.split("/")[0]?.toLowerCase() ?? ""}/`;
    const matched = mapPaths.get(topDir);
    if (matched) {
      highlighted.add(matched);
    }
  }

  const deepDiveFiles: SectionDeepDiveFile[] = uniqueFiles.map((filePath, index) => {
    if (index === 0) {
      return {
        path: filePath,
        roleInIssue: `Possible implementation location for the ${desk.roleTitle} role.`,
        changeHint: `Isolate the faulty branch for #${issue.number} and guard boundary inputs without altering public signatures.`,
      };
    }
    if (index === uniqueFiles.length - 1) {
      return {
        path: filePath,
        roleInIssue: "Suggested location for a regression test.",
        changeHint: `Write a failing test asserting the expected outcome for #${issue.number}, then confirm it turns green after the fix.`,
      };
    }
    return {
      path: filePath,
      roleInIssue: "Possible location for supporting validation or helper logic.",
      changeHint: "Keep validation strict and ensure error diagnostics remain clear and actionable.",
    };
  });

  const lowerLang = snapshot.language.toLowerCase();
  const suggestedTestCommand =
    lowerLang === "python"
      ? `pytest ${testFile}`
      : lowerLang === "rust"
        ? `cargo test ${keyword.replace(/-/g, "_")}`
        : snapshot.fullName.toLowerCase() === "vercel/next.js"
          ? `pnpm test-dev ${testFile}`
          : `npx vitest run ${testFile}`;

  return {
    blastRadiusFiles: uniqueFiles,
    highlightedDirPaths: Array.from(highlighted),
    deepDiveFiles,
    suggestedTestCommand,
  };
}

function buildScopedIssues(
  snapshot: GitHubRepoSnapshot,
  desk: Desk,
  codebaseMap: CodebaseNode[],
): ScopedIssueCard[] {
  const ranked = snapshot.openIssues.map((issue) => ({
    issue,
    score: scoreRoleIssue(desk.roleTitle, desk.territoryPaths, issue),
  })).sort((a, b) => b.score - a.score);

  const cards: ScopedIssueCard[] = ranked.slice(0, 5).map(({ issue, score }) => {
    const difficulty = inferDifficulty(issue);
    const {
      blastRadiusFiles,
      highlightedDirPaths,
      deepDiveFiles,
      suggestedTestCommand,
    } = buildBlastRadiusAndDeepDive(issue, desk, snapshot, codebaseMap);

    const labels = issue.labels.slice(0, 4);

    const plainEnglishSummary =
      issue.summary.trim().length > 0
        ? issue.summary.trim()
        : issue.title;

    const deepDiveSummary = `The scout infers these paths from the issue title and your ${desk.roleTitle} role. Check the repository for the actual implementation and test locations.`;

    return {
      id: `issue-${desk.id}-${issue.number}`,
      issueNumber: issue.number,
      roleMatch: score > 0,
      title: issue.title,
      issueUrl: issue.url,
      difficulty,
      labels,
      plainEnglishSummary,
      blastRadiusFiles,
      highlightedDirPaths,
      deepDiveSummary,
      deepDiveFiles,
      suggestedTestCommand,
    };
  });

  return cards;
}

export async function runDeskScout(desk: Desk): Promise<DeskRecon> {
  const { owner, name } = parseRepoOwnerAndName(desk.repoFullName);

  const snapshot = await fetchRepoSnapshot(owner, name, {
    description: desk.orientationSummary,
    orientationSummary: desk.orientationSummary,
    houseRules: desk.houseRules,
    territoryPaths: desk.territoryPaths,
  });

  const codebaseMap = buildCodebaseMap(snapshot, desk);
  const orientationSummary = buildOrientationSummary(snapshot, desk);
  const houseRules = buildHouseRules(snapshot, desk);
  const issues = buildScopedIssues(snapshot, desk, codebaseMap);

  return DeskReconSchema.parse({
    deskId: desk.id,
    repoFullName: snapshot.fullName,
    repoUrl: snapshot.url,
    roleTitle: desk.roleTitle,
    source: snapshot.source,
    scannedAt: new Date().toISOString(),
    orientationSummary,
    houseRules,
    codebaseMap,
    issues,
  });
}
