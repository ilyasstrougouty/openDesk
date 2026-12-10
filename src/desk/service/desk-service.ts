import {
  deleteDesk,
  findCuratedRepoByFullName,
  readCuratedRepos,
  readDesks,
  upsertDesk,
} from "@/desk/repo/desk-store";
import type {
  CuratedRepo,
  Desk,
  DiscoveredRole,
  EnrollDeskInput,
} from "@/desk/types";

export interface ParsedGitHubRepo {
  owner: string;
  name: string;
  fullName: string;
  url: string;
}

interface GitHubRepoApiPayload {
  name?: unknown;
  full_name?: unknown;
  html_url?: unknown;
  description?: unknown;
  language?: unknown;
  stargazers_count?: unknown;
  topics?: unknown;
}

const OWNER_SEGMENT_REGEX = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
const REPO_SEGMENT_REGEX = /^[A-Za-z0-9_.-]{1,100}$/;

export function parseGitHubRepoInput(raw: string): ParsedGitHubRepo {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error("Enter a GitHub repository URL or owner/repo.");
  }

  let cleaned = trimmed;

  if (/^https?:\/\//i.test(cleaned)) {
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(cleaned);
    } catch {
      throw new Error(
        "Invalid GitHub URL. Use https://github.com/owner/repo or owner/repo.",
      );
    }

    const hostname = parsedUrl.hostname.toLowerCase();
    if (hostname !== "github.com" && hostname !== "www.github.com") {
      throw new Error(
        "Only GitHub repositories are supported. Use https://github.com/owner/repo.",
      );
    }
    cleaned = parsedUrl.pathname;
  } else {
    cleaned = cleaned.replace(/^(?:www\.)?github\.com\//i, "");
  }

  cleaned = cleaned.replace(/^\/+|\/+$/g, "");
  const segments = cleaned.split("/").filter(Boolean);

  if (segments.length < 2) {
    throw new Error(
      "Could not parse owner and repository name. Use owner/repo or https://github.com/owner/repo.",
    );
  }

  const owner = segments[0];
  const name = segments[1].replace(/\.git$/i, "");

  if (!OWNER_SEGMENT_REGEX.test(owner) || !REPO_SEGMENT_REGEX.test(name) || name === "." || name === "..") {
    throw new Error(
      `Invalid GitHub repository "${owner}/${name}". Check the owner and repo name and try again.`,
    );
  }

  const fullName = `${owner}/${name}`;
  return {
    owner,
    name,
    fullName,
    url: `https://github.com/${fullName}`,
  };
}

function formatStarCount(count: number): string {
  if (count >= 1000) {
    const thousands = count / 1000;
    return thousands >= 100
      ? `${Math.round(thousands)}k`
      : `${thousands.toFixed(1).replace(/\.0$/, "")}k`;
  }
  return String(count);
}

function inferRolesForRepo(params: {
  slugBase: string;
  name: string;
  language: string;
  topics: string[];
  description: string;
}): DiscoveredRole[] {
  const haystack = [
    params.name,
    params.language,
    params.description,
    ...params.topics,
  ]
    .join(" ")
    .toLowerCase();

  const isMlPython =
    params.language.toLowerCase() === "python" ||
    /\b(ml|ai|llm|pytorch|torch|transformers|eval|agent|model|data|notebook|dataset)\b/.test(
      haystack,
    );

  const isTsJs =
    ["typescript", "javascript", "tsx", "jsx"].includes(params.language.toLowerCase()) ||
    /\b(react|next|nextjs|vue|svelte|frontend|web|ui|tailwind|node|vite)\b/.test(
      haystack,
    );

  const isSystems =
    ["rust", "go", "c", "c++", "zig"].includes(params.language.toLowerCase()) ||
    /\b(cli|runtime|compiler|sandbox|kernel|engine)\b/.test(haystack);

  if (isMlPython) {
    return [
      {
        id: `${params.slugBase}-ai-engineer`,
        title: "AI Engineer",
        slug: "ai-engineer",
        accent: "teal",
        territoryPaths: ["src/", "evals/", "agents/"],
        issueCount: 9,
        summary:
          "Build and harden model inference pipelines, prompt/tool interfaces, and evaluation loops.",
      },
      {
        id: `${params.slugBase}-data-scientist`,
        title: "Data Scientist",
        slug: "data-scientist",
        accent: "amber",
        territoryPaths: ["models/", "data/", "notebooks/"],
        issueCount: 7,
        summary:
          "Investigate numerical edge cases, dataset preprocessing, and training metric regressions.",
      },
      {
        id: `${params.slugBase}-test-eval`,
        title: "Test & Eval Engineer",
        slug: "test-eval-engineer",
        accent: "emerald",
        territoryPaths: ["tests/", "benchmarks/", ".github/workflows/"],
        issueCount: 5,
        summary:
          "Write deterministic pytest fixtures and tighten CI verification gates for model changes.",
      },
    ];
  }

  if (isTsJs) {
    return [
      {
        id: `${params.slugBase}-frontend-engineer`,
        title: "Frontend Engineer",
        slug: "frontend-engineer",
        accent: "sky",
        territoryPaths: ["src/components/", "src/app/", "packages/ui/"],
        issueCount: 8,
        summary:
          "Improve UI interactions, accessibility, state transitions, and layout stability.",
      },
      {
        id: `${params.slugBase}-backend-runtime`,
        title: "Backend & Runtime",
        slug: "backend-runtime",
        accent: "teal",
        territoryPaths: ["src/server/", "src/api/", "packages/core/"],
        issueCount: 6,
        summary:
          "Own API routes, data validation schemas, caching, and runtime reliability.",
      },
      {
        id: `${params.slugBase}-qa-bug-fixer`,
        title: "QA & Bug Fixer",
        slug: "qa-bug-fixer",
        accent: "emerald",
        territoryPaths: ["tests/", "e2e/", "__tests__/"],
        issueCount: 5,
        summary:
          "Turn bug reports into failing Red tests and verify clean Green fixes across builds.",
      },
    ];
  }

  if (isSystems) {
    return [
      {
        id: `${params.slugBase}-systems-runtime`,
        title: "Systems & Runtime",
        slug: "systems-runtime",
        accent: "amber",
        territoryPaths: ["src/", "crates/", "internal/"],
        issueCount: 7,
        summary:
          "Maintain core execution loops, concurrency safety, and low-overhead primitives.",
      },
      {
        id: `${params.slugBase}-cli-tooling`,
        title: "CLI & Tooling",
        slug: "cli-tooling",
        accent: "teal",
        territoryPaths: ["cmd/", "cli/", "scripts/"],
        issueCount: 5,
        summary:
          "Improve developer ergonomics, command flags, error diagnostics, and output formatting.",
      },
      {
        id: `${params.slugBase}-qa-reliability`,
        title: "QA & Reliability",
        slug: "qa-reliability",
        accent: "emerald",
        territoryPaths: ["tests/", ".github/workflows/"],
        issueCount: 4,
        summary:
          "Expand integration test coverage and eliminate flaky platform-specific test failures.",
      },
    ];
  }

  return [
    {
      id: `${params.slugBase}-core-contributor`,
      title: "Core Contributor",
      slug: "core-contributor",
      accent: "teal",
      territoryPaths: ["src/", "lib/"],
      issueCount: 6,
      summary:
        "Implement scoped feature requests and clean refactors aligned with repo architecture.",
    },
    {
      id: `${params.slugBase}-bug-fixer`,
      title: "Bug Fixer",
      slug: "bug-fixer",
      accent: "amber",
      territoryPaths: ["src/", "tests/"],
      issueCount: 5,
      summary:
        "Reproduce open issues with failing tests and ship minimal, verified patches.",
    },
    {
      id: `${params.slugBase}-docs-tests`,
      title: "Docs & Tests",
      slug: "docs-tests",
      accent: "emerald",
      territoryPaths: ["docs/", "tests/", "CONTRIBUTING.md"],
      issueCount: 4,
      summary:
        "Keep contributor guides, examples, and regression test suites accurate and up to date.",
    },
  ];
}

function buildHouseRules(language: string): string[] {
  const lower = language.toLowerCase();
  if (lower === "python") {
    return [
      "Run `pytest` and `ruff check` locally before opening a pull request.",
      "Add a targeted unit test reproducing the issue before applying your fix.",
      "Keep changes tightly scoped to your role territory and document edge cases.",
    ];
  }
  if (lower === "typescript" || lower === "javascript") {
    return [
      "Run typecheck, linter, and unit tests (`npm test` / `pnpm test`) before opening a PR.",
      "Avoid `any` types and preserve strict schema validation at API boundaries.",
      "Start with a failing Red test that reproduces the reported issue.",
    ];
  }
  if (lower === "rust") {
    return [
      "Run `cargo test` and `cargo clippy --all-targets` before opening a PR.",
      "Keep unsafe code out of PRs unless explicitly justified and tested.",
      "Include a regression test for every behavioral fix.",
    ];
  }
  return [
    "Review CONTRIBUTING.md and run the repository's CI test suite locally.",
    "Write a failing acceptance test before editing production code.",
    "Keep diffs focused, readable, and free of unrelated formatting churn.",
  ];
}

export function getCuratedRepos(): CuratedRepo[] {
  return readCuratedRepos();
}

export function listDesks(): Desk[] {
  return readDesks();
}

export function enrollDesk(input: EnrollDeskInput): Desk {
  return upsertDesk(input);
}

export function removeDesk(id: string): boolean {
  return deleteDesk(id);
}

export async function scanRepository(repoInput: string): Promise<CuratedRepo> {
  const parsed = parseGitHubRepoInput(repoInput);

  const curated = findCuratedRepoByFullName(parsed.fullName);
  if (curated) {
    return curated;
  }

  let description = `Open-source repository ${parsed.fullName} scanned for verified contributor roles.`;
  let language = "TypeScript";
  let stars = "Live";
  let topics: string[] = [];
  let canonicalFullName = parsed.fullName;
  let canonicalUrl = parsed.url;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3500);

  try {
    const response = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.name)}`,
      {
        method: "GET",
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "OpenDesk/0.1",
        },
        signal: controller.signal,
      },
    );

    if (response.ok) {
      const payload = (await response.json()) as GitHubRepoApiPayload;
      if (typeof payload.full_name === "string" && payload.full_name.includes("/")) {
        canonicalFullName = payload.full_name;
      }
      if (typeof payload.html_url === "string" && payload.html_url.startsWith("http")) {
        canonicalUrl = payload.html_url;
      }
      if (typeof payload.description === "string" && payload.description.trim().length > 0) {
        description = payload.description.trim();
      }
      if (typeof payload.language === "string" && payload.language.trim().length > 0) {
        language = payload.language.trim();
      } else {
        language = "Multi-language";
      }
      if (typeof payload.stargazers_count === "number" && Number.isFinite(payload.stargazers_count)) {
        stars = formatStarCount(payload.stargazers_count);
      }
      if (Array.isArray(payload.topics)) {
        topics = payload.topics.filter((t): t is string => typeof t === "string");
      }
    }
  } catch {
    // Offline, timed out, or rate-limited: gracefully fall back to inferred metadata.
  } finally {
    clearTimeout(timeoutId);
  }

  const slugBase = canonicalFullName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const roles = inferRolesForRepo({
    slugBase,
    name: parsed.name,
    language,
    topics,
    description,
  });

  const topicNote =
    topics.length > 0
      ? ` Key topics: ${topics.slice(0, 4).join(", ")}.`
      : "";

  return {
    id: `repo-${slugBase}`,
    owner: parsed.owner,
    name: parsed.name,
    fullName: canonicalFullName,
    url: canonicalUrl,
    description,
    language,
    stars,
    orientationSummary: `Primary stack: ${language}.${topicNote} OpenDesk inferred ${roles.length} contributor territories and standard Red -> Green -> Verified CI checks.`,
    houseRules: buildHouseRules(language),
    roles,
  };
}
