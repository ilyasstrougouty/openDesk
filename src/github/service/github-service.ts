import {
  GitHubRepoSnapshotSchema,
  type GitHubIssue,
  type GitHubRepoSnapshot,
} from "@/github/types";

export interface RepoSnapshotFallback {
  description: string;
  orientationSummary?: string;
  houseRules?: string[];
  territoryPaths?: string[];
}

interface GitHubRepoApiResponse {
  full_name?: unknown;
  html_url?: unknown;
  description?: unknown;
  default_branch?: unknown;
  language?: unknown;
  stargazers_count?: unknown;
}

interface GitHubContentItemApiResponse {
  name?: unknown;
  type?: unknown;
}

interface GitHubIssueLabelApiResponse {
  name?: unknown;
}

interface GitHubIssueApiResponse {
  number?: unknown;
  title?: unknown;
  html_url?: unknown;
  body?: unknown;
  labels?: unknown;
  updated_at?: unknown;
  pull_request?: unknown;
}

interface CuratedRepoProfile {
  description: string;
  defaultBranch: string;
  language: string;
  stars: string;
  topLevelDirs: string[];
  workflowFiles: string[];
  contributingExcerpt: string;
  openIssues: GitHubIssue[];
}

const GITHUB_TIMEOUT_MS = 3500;

const CURATED_SNAPSHOTS: Record<string, CuratedRepoProfile> = {
  "ilyasstrougouty/opendesk": {
    description:
      "Verified, agentic contribution harness for open source with scoped Codex pipelines and deterministic CI gates.",
    defaultBranch: "main",
    language: "TypeScript",
    stars: "1.2k",
    topLevelDirs: ["src", "tests", "docs", "scripts", ".github"],
    workflowFiles: ["ci.yml", "arch-lint.yml", "doc-garden.yml"],
    contributingExcerpt:
      "Follow strict unidirectional layering (types -> config -> repo -> service -> runtime -> ui) and run `npm run verify` before opening a PR.",
    openIssues: [
      {
        number: 104,
        title: "Scout harness should cache GitHub API snapshots during rapid desk switches",
        url: "https://github.com/ilyasstrougouty/openDesk/issues/104",
        labels: ["enhancement", "harness", "good first issue"],
        summary:
          "Switching between enrolled desks triggers redundant GitHub REST requests. Add a short-lived TTL cache with clean invalidation on manual rescan.",
        updatedAt: "2026-04-02T14:10:00.000Z",
      },
      {
        number: 112,
        title: "Enforce sandbox path traversal guardrails for repository slugs containing dots",
        url: "https://github.com/ilyasstrougouty/openDesk/issues/112",
        labels: ["bug", "security", "harness"],
        summary:
          "Repositories with dots in their names like vercel/next.js must resolve safely inside the temp sandbox root while strictly rejecting parent traversal segments.",
        updatedAt: "2026-04-04T09:25:00.000Z",
      },
      {
        number: 118,
        title: "Include detected .github/workflows checks in synthesized desk house rules",
        url: "https://github.com/ilyasstrougouty/openDesk/issues/118",
        labels: ["enhancement", "scout"],
        summary:
          "When a repository defines CI workflows under .github/workflows/, surface those concrete verification gates inside the Desk Room house rules checklist.",
        updatedAt: "2026-04-05T17:40:00.000Z",
      },
      {
        number: 121,
        title: "Highlight overlapping role territory directories in the Codebase Mini-Map",
        url: "https://github.com/ilyasstrougouty/openDesk/issues/121",
        labels: ["ux", "mission", "medium"],
        summary:
          "Ensure every scoped issue card maps its blast-radius files back to top-level Codebase Mini-Map nodes so selecting an issue illuminates affected directories.",
        updatedAt: "2026-04-06T11:15:00.000Z",
      },
    ],
  },
  "openai/codex": {
    description:
      "Lightweight coding agent that runs in your terminal with sandboxed command execution and patch workflows.",
    defaultBranch: "main",
    language: "Rust",
    stars: "38.4k",
    topLevelDirs: ["codex-rs", "codex-cli", "docs", "scripts", ".github"],
    workflowFiles: ["rust-ci.yml", "clippy.yml", "release.yml"],
    contributingExcerpt:
      "Run `cargo test --workspace` and `cargo clippy --all-targets`. Keep sandbox approval policies fail-closed.",
    openIssues: [
      {
        number: 2418,
        title: "Preserve structured tool-call stderr when sandboxed command times out",
        url: "https://github.com/openai/codex/issues/2418",
        labels: ["bug", "core", "sandbox"],
        summary:
          "When a subprocess hits the exec timeout, partial stderr diagnostics are dropped before returning the tool result to the agent loop.",
        updatedAt: "2026-04-01T18:30:00.000Z",
      },
      {
        number: 2441,
        title: "Add deterministic snapshot test for multi-hunk unified diff rendering in TUI",
        url: "https://github.com/openai/codex/issues/2441",
        labels: ["good first issue", "tui", "testing"],
        summary:
          "Multi-file patch previews occasionally misalign hunk headers on narrow terminals. Add an insta snapshot covering 80-column widths.",
        updatedAt: "2026-04-03T12:00:00.000Z",
      },
      {
        number: 2465,
        title: "Reject symlink escape outside workspace root in Linux Landlock policy builder",
        url: "https://github.com/openai/codex/issues/2465",
        labels: ["security", "linux-sandbox", "hard"],
        summary:
          "Canonicalize writable roots before registering Landlock rules so symlinks inside the workspace cannot grant write access to parent directories.",
        updatedAt: "2026-04-05T08:45:00.000Z",
      },
      {
        number: 2479,
        title: "Emit explicit exit code when headless exec session aborts on context limit",
        url: "https://github.com/openai/codex/issues/2479",
        labels: ["enhancement", "exec", "ai"],
        summary:
          "Automation harnesses calling `codex exec` need a distinct non-zero exit code when compaction fails so CI pipelines can retry cleanly.",
        updatedAt: "2026-04-06T16:20:00.000Z",
      },
    ],
  },
  "vercel/next.js": {
    description:
      "The React Framework for the Web — App Router, Server Components, Turbopack, and production bundling.",
    defaultBranch: "canary",
    language: "TypeScript",
    stars: "131k",
    topLevelDirs: ["packages", "turbopack", "test", "docs", "scripts", ".github"],
    workflowFiles: ["build_and_test.yml", "lint.yml", "turbopack-test.yml"],
    contributingExcerpt:
      "Add an isolated reproduction under `test/e2e/` or `test/unit/` and run `pnpm lint` plus targeted `pnpm test-dev`.",
    openIssues: [
      {
        number: 78120,
        title: "App Router route handler drops custom Cache-Control header on 304 responses",
        url: "https://github.com/vercel/next.js/issues/78120",
        labels: ["bug", "area: app-router"],
        summary:
          "Conditional requests returning 304 Not Modified strip explicit stale-while-revalidate directives configured in NextResponse headers.",
        updatedAt: "2026-04-02T10:15:00.000Z",
      },
      {
        number: 78205,
        title: "Prefetch queue does not cancel stale segment fetches after rapid link hover",
        url: "https://github.com/vercel/next.js/issues/78205",
        labels: ["performance", "client-router", "medium"],
        summary:
          "Hovering across dense navigation menus leaves superseded prefetch requests active instead of aborting their controllers.",
        updatedAt: "2026-04-04T15:50:00.000Z",
      },
      {
        number: 78244,
        title: "Stabilize hydration mismatch e2e fixture for streaming Suspense boundaries",
        url: "https://github.com/vercel/next.js/issues/78244",
        labels: ["good first issue", "testing", "e2e"],
        summary:
          "The streaming fallback test relies on a fixed sleep instead of polling for the resolved DOM marker, causing intermittent CI flakes.",
        updatedAt: "2026-04-05T20:05:00.000Z",
      },
      {
        number: 78290,
        title: "Preserve typed params promise error message when dynamic segment is malformed",
        url: "https://github.com/vercel/next.js/issues/78290",
        labels: ["dx", "app-router", "easy"],
        summary:
          "Malformed percent-encoded dynamic route segments throw a generic URIError without indicating which route parameter failed decoding.",
        updatedAt: "2026-04-06T09:10:00.000Z",
      },
    ],
  },
  "huggingface/transformers": {
    description:
      "State-of-the-art Machine Learning for PyTorch, TensorFlow, and JAX with modular model architectures.",
    defaultBranch: "main",
    language: "Python",
    stars: "143k",
    topLevelDirs: ["src", "tests", "utils", "docs", "examples", ".github"],
    workflowFiles: ["self-push.yml", "pr_run_slow.yml", "check_code_quality.yml"],
    contributingExcerpt:
      "Run `make style`, `make quality`, and targeted `pytest tests/models/<arch>/` suites before opening a PR.",
    openIssues: [
      {
        number: 36410,
        title: "StaticCache raises shape mismatch when batch size changes between generate() calls",
        url: "https://github.com/huggingface/transformers/issues/36410",
        labels: ["bug", "generation", "medium"],
        summary:
          "Reusing a pre-allocated StaticCache with a smaller batch size triggers a silent broadcast error instead of validating max_batch_size explicitly.",
        updatedAt: "2026-04-02T13:45:00.000Z",
      },
      {
        number: 36452,
        title: "Trainer cosine scheduler with min_lr emits NaN when warmup_steps equals max_steps",
        url: "https://github.com/huggingface/transformers/issues/36452",
        labels: ["bug", "trainer", "good first issue"],
        summary:
          "Division by zero occurs in cosine decay progress calculation when warmup_steps >= num_training_steps during short fine-tuning runs.",
        updatedAt: "2026-04-04T07:30:00.000Z",
      },
      {
        number: 36489,
        title: "Left-padded attention mask drifts in sliding-window FlashAttention2 models",
        url: "https://github.com/huggingface/transformers/issues/36489",
        labels: ["bug", "models", "hard"],
        summary:
          "Batched inference with left padding misaligns sliding-window query offsets, degrading generation parity against eager attention.",
        updatedAt: "2026-04-05T19:12:00.000Z",
      },
      {
        number: 36504,
        title: "Add fast regression test for tokenizer chat_template truncation edge case",
        url: "https://github.com/huggingface/transformers/issues/36504",
        labels: ["testing", "tokenization", "easy"],
        summary:
          "Cover multi-turn assistant messages where apply_chat_template truncates past the final special delimiter token.",
        updatedAt: "2026-04-06T12:40:00.000Z",
      },
    ],
  },
};

function formatStarCount(count: number): string {
  if (count >= 1000) {
    const thousands = count / 1000;
    return thousands >= 100
      ? `${Math.round(thousands)}k`
      : `${thousands.toFixed(1).replace(/\.0$/, "")}k`;
  }
  return String(count);
}

function buildHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "OpenDesk/0.1",
  };
  const token = process.env.GITHUB_PAT_TOKEN?.trim();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function fetchGitHubJson<T>(
  url: string,
): Promise<{ ok: true; data: T } | { ok: false; status: number }> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), GITHUB_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: buildHeaders(),
      signal: controller.signal,
    });

    if (!response.ok) {
      return { ok: false, status: response.status };
    }

    const data = (await response.json()) as T;
    return { ok: true, data };
  } catch {
    return { ok: false, status: 0 };
  } finally {
    clearTimeout(timeoutId);
  }
}

export class RepositoryLookupError extends Error {
  constructor(message: string, readonly status: 404 | 503) {
    super(message);
  }
}

export interface RepositoryRoleIssue {
  number: number;
  title: string;
  labels: string[];
}

export async function fetchRoleEvidence(owner: string, name: string) {
  const base = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`;
  const repo = await fetchGitHubJson<GitHubRepoApiResponse>(base);
  if (!repo.ok) {
    if (repo.status === 404) {
      throw new RepositoryLookupError("Repository not found. Check the name and make sure it is public.", 404);
    }
    throw new RepositoryLookupError("GitHub is unavailable. Try again or choose a curated repository.", 503);
  }

  const [root, issueResponse] = await Promise.all([
    fetchGitHubJson<GitHubContentItemApiResponse[]>(`${base}/contents`),
    fetchGitHubJson<GitHubIssueApiResponse[]>(`${base}/issues?state=open&per_page=50`),
  ]);
  if (!root.ok && root.status !== 404) {
    throw new RepositoryLookupError("GitHub could not return the repository files. Try scanning again.", 503);
  }
  const entries = root.ok && Array.isArray(root.data) ? root.data : [];
  const paths: string[] = [];
  const containers: string[] = [];
  for (const entry of entries) {
    if (typeof entry?.name !== "string") continue;
    if (entry.type === "dir") {
      paths.push(`${entry.name}/`);
      if (["packages", "apps", "crates", "src", "lib", ".github"].includes(entry.name)) {
        containers.push(entry.name);
      }
    } else if (entry.type === "file") {
      paths.push(entry.name);
    }
  }
  const nested = await Promise.all(containers.map(dir =>
    fetchGitHubJson<GitHubContentItemApiResponse[]>(`${base}/contents/${encodeURIComponent(dir)}`)
  ));
  nested.forEach((response, index) => {
    if (!response.ok || !Array.isArray(response.data)) return;
    for (const entry of response.data) {
      if (typeof entry?.name !== "string") continue;
      if (entry.type !== "dir" && entry.type !== "file") continue;
      paths.push(`${containers[index]}/${entry.name}${entry.type === "dir" ? "/" : ""}`);
    }
  });

  const issues: RepositoryRoleIssue[] = [];
  if (issueResponse.ok && Array.isArray(issueResponse.data)) {
    for (const item of issueResponse.data) {
      if (item?.pull_request || typeof item?.number !== "number" || typeof item.title !== "string") continue;
      const labels = (Array.isArray(item.labels) ? item.labels : []).flatMap(label => {
        const value = typeof label === "string" ? label : label?.name;
        return typeof value === "string" ? [value] : [];
      });
      issues.push({ number: item.number, title: item.title, labels });
    }
  }

  const data = repo.data;
  const fullName = typeof data.full_name === "string" ? data.full_name : `${owner}/${name}`;
  return {
    fullName,
    description: typeof data.description === "string" ? data.description : "",
    language: typeof data.language === "string" ? data.language : "Multi-language",
    stars: typeof data.stargazers_count === "number" ? formatStarCount(data.stargazers_count) : "",
    paths,
    issues,
    issuesAvailable: issueResponse.ok,
  };
}

function summarizeIssueBody(body: unknown, title: string): string {
  if (typeof body !== "string" || body.trim().length === 0) {
    return `Investigate and resolve "${title}" with a focused regression test.`;
  }

  const cleaned = body
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) {
    return `Investigate and resolve "${title}" with a focused regression test.`;
  }

  return cleaned.length > 220 ? `${cleaned.slice(0, 217).trimEnd()}...` : cleaned;
}

function inferLanguageFromFallback(fallback?: RepoSnapshotFallback): string {
  const haystack = [
    fallback?.description ?? "",
    fallback?.orientationSummary ?? "",
    ...(fallback?.houseRules ?? []),
    ...(fallback?.territoryPaths ?? []),
  ]
    .join(" ")
    .toLowerCase();

  if (/\b(pytest|ruff|python|\.py)\b/.test(haystack)) return "Python";
  if (/\b(cargo|clippy|rust|\.rs|crates\/)\b/.test(haystack)) return "Rust";
  if (/\b(go test|golang|\.go|cmd\/)\b/.test(haystack)) return "Go";
  return "TypeScript";
}

function extractTopLevelRoots(territoryPaths?: string[]): string[] {
  const roots = new Set<string>(["src", "tests", "docs", "scripts", ".github"]);
  if (territoryPaths) {
    for (const rawPath of territoryPaths) {
      const normalized = rawPath.replace(/\\/g, "/").replace(/^\/+/, "");
      const firstSegment = normalized.split("/")[0]?.trim();
      if (firstSegment && !firstSegment.includes(".") && firstSegment !== "..") {
        roots.add(firstSegment);
      }
    }
  }
  return Array.from(roots).slice(0, 8);
}

function buildGenericFallbackProfile(
  owner: string,
  name: string,
  fallback?: RepoSnapshotFallback,
): CuratedRepoProfile {
  const fullName = `${owner}/${name}`;
  const repoUrl = `https://github.com/${fullName}`;
  const language = inferLanguageFromFallback(fallback);
  const topLevelDirs = extractTopLevelRoots(fallback?.territoryPaths);
  const primaryDir = topLevelDirs[0] ?? "src";

  const workflowFiles =
    language === "Python"
      ? ["ci.yml", "pytest.yml", "ruff.yml"]
      : language === "Rust"
        ? ["ci.yml", "clippy.yml"]
        : ["ci.yml", "test.yml", "lint.yml"];

  return {
    description:
      fallback?.description?.trim() ||
      `Open-source ${language} repository ${fullName} configured for verified contributor missions.`,
    defaultBranch: "main",
    language,
    stars: "Live",
    topLevelDirs,
    workflowFiles,
    contributingExcerpt:
      fallback?.orientationSummary?.trim() ||
      `Run the local ${language} test and lint suites before opening a pull request.`,
    openIssues: [
      {
        number: 41,
        title: `Add deterministic unit test coverage for edge cases in ${primaryDir}/`,
        url: `${repoUrl}/issues/41`,
        labels: ["good first issue", "testing"],
        summary: `Reproduce boundary input handling in ${primaryDir}/ with a failing Red test and verify clean recovery without regressions.`,
        updatedAt: "2026-04-02T11:20:00.000Z",
      },
      {
        number: 56,
        title: `Guard against malformed configuration payloads in ${name} runtime`,
        url: `${repoUrl}/issues/56`,
        labels: ["bug", "validation"],
        summary:
          "Invalid or partial configuration objects currently surface opaque runtime errors instead of structured validation feedback.",
        updatedAt: "2026-04-04T14:05:00.000Z",
      },
      {
        number: 63,
        title: `Improve error diagnostics and retry semantics for ${name} CLI workflow`,
        url: `${repoUrl}/issues/63`,
        labels: ["enhancement", "dx"],
        summary:
          "Surface actionable remediation hints when external checks time out and ensure transient failures clean up partial state.",
        updatedAt: "2026-04-05T16:40:00.000Z",
      },
      {
        number: 72,
        title: "Eliminate flaky timing assumption in CI integration suite",
        url: `${repoUrl}/issues/72`,
        labels: ["bug", "ci", "medium"],
        summary:
          "Replace fixed sleep intervals in integration tests with deterministic state polling so CI passes reliably across runners.",
        updatedAt: "2026-04-06T09:55:00.000Z",
      },
    ],
  };
}

function buildFallbackSnapshot(
  owner: string,
  name: string,
  fallback?: RepoSnapshotFallback,
  overrides?: Partial<{
    fullName: string;
    url: string;
    description: string;
    defaultBranch: string;
    language: string;
    stars: string;
    topLevelDirs: string[];
    workflowFiles: string[];
  }>,
): GitHubRepoSnapshot {
  const fullName = overrides?.fullName ?? `${owner}/${name}`;
  const curated =
    CURATED_SNAPSHOTS[fullName.toLowerCase()] ??
    CURATED_SNAPSHOTS[`${owner}/${name}`.toLowerCase()] ??
    buildGenericFallbackProfile(owner, name, fallback);

  return GitHubRepoSnapshotSchema.parse({
    owner,
    name,
    fullName,
    url: overrides?.url ?? `https://github.com/${fullName}`,
    description: overrides?.description ?? curated.description,
    defaultBranch: overrides?.defaultBranch ?? curated.defaultBranch,
    language: overrides?.language ?? curated.language,
    stars: overrides?.stars ?? curated.stars,
    topLevelDirs:
      overrides?.topLevelDirs && overrides.topLevelDirs.length > 0
        ? overrides.topLevelDirs
        : curated.topLevelDirs,
    workflowFiles:
      overrides?.workflowFiles && overrides.workflowFiles.length > 0
        ? overrides.workflowFiles
        : curated.workflowFiles,
    contributingExcerpt: curated.contributingExcerpt,
    openIssues: curated.openIssues,
    source: "curated_fallback",
  });
}

export async function fetchRepoSnapshot(
  owner: string,
  name: string,
  fallback?: RepoSnapshotFallback,
): Promise<GitHubRepoSnapshot> {
  const cleanOwner = owner.trim();
  const cleanName = name.trim();
  const encodedOwner = encodeURIComponent(cleanOwner);
  const encodedName = encodeURIComponent(cleanName);
  const baseApi = `https://api.github.com/repos/${encodedOwner}/${encodedName}`;

  const [repoRes, contentsRes, workflowsRes, issuesRes] = await Promise.all([
    fetchGitHubJson<GitHubRepoApiResponse>(baseApi),
    fetchGitHubJson<GitHubContentItemApiResponse[]>(`${baseApi}/contents`),
    fetchGitHubJson<GitHubContentItemApiResponse[]>(`${baseApi}/contents/.github/workflows`),
    fetchGitHubJson<GitHubIssueApiResponse[]>(`${baseApi}/issues?state=open&per_page=10`),
  ]);

  if (!repoRes.ok || !contentsRes.ok || !issuesRes.ok) {
    return buildFallbackSnapshot(cleanOwner, cleanName, fallback);
  }

  // Missing .github/workflows (404) is valid for some repos; other failures trigger fallback.
  if (!workflowsRes.ok && workflowsRes.status !== 404) {
    return buildFallbackSnapshot(cleanOwner, cleanName, fallback);
  }

  const repoPayload = repoRes.data;
  const canonicalFullName =
    typeof repoPayload.full_name === "string" && repoPayload.full_name.includes("/")
      ? repoPayload.full_name
      : `${cleanOwner}/${cleanName}`;
  const canonicalUrl =
    typeof repoPayload.html_url === "string" && repoPayload.html_url.startsWith("http")
      ? repoPayload.html_url
      : `https://github.com/${canonicalFullName}`;
  const description =
    typeof repoPayload.description === "string" && repoPayload.description.trim().length > 0
      ? repoPayload.description.trim()
      : fallback?.description?.trim() || `Open-source repository ${canonicalFullName}.`;
  const defaultBranch =
    typeof repoPayload.default_branch === "string" && repoPayload.default_branch.trim().length > 0
      ? repoPayload.default_branch.trim()
      : "main";
  const language =
    typeof repoPayload.language === "string" && repoPayload.language.trim().length > 0
      ? repoPayload.language.trim()
      : inferLanguageFromFallback(fallback);
  const stars =
    typeof repoPayload.stargazers_count === "number" &&
    Number.isFinite(repoPayload.stargazers_count)
      ? formatStarCount(repoPayload.stargazers_count)
      : "Live";

  const topLevelDirs = Array.isArray(contentsRes.data)
    ? contentsRes.data
        .filter(
          (item): item is { name: string; type: string } =>
            typeof item?.name === "string" && item.type === "dir",
        )
        .map((item) => item.name)
    : [];

  const workflowFiles =
    workflowsRes.ok && Array.isArray(workflowsRes.data)
      ? workflowsRes.data
          .filter(
            (item): item is { name: string; type: string } =>
              typeof item?.name === "string" && item.type === "file",
          )
          .map((item) => item.name)
      : [];

  const openIssues: GitHubIssue[] = Array.isArray(issuesRes.data)
    ? issuesRes.data
        .filter((item) => {
          if (!item || typeof item !== "object") return false;
          if ("pull_request" in item && item.pull_request !== undefined) return false;
          return (
            typeof item.number === "number" &&
            Number.isInteger(item.number) &&
            item.number > 0 &&
            typeof item.title === "string" &&
            item.title.trim().length > 0 &&
            typeof item.html_url === "string" &&
            item.html_url.startsWith("http")
          );
        })
        .map((item) => {
          const labels = Array.isArray(item.labels)
            ? item.labels
                .map((label) => {
                  if (typeof label === "string") return label;
                  const obj = label as GitHubIssueLabelApiResponse;
                  return typeof obj?.name === "string" ? obj.name : null;
                })
                .filter((label): label is string => Boolean(label && label.trim().length > 0))
            : [];

          const title = (item.title as string).trim();
          return {
            number: item.number as number,
            title,
            url: item.html_url as string,
            labels,
            summary: summarizeIssueBody(item.body, title),
            updatedAt:
              typeof item.updated_at === "string" && item.updated_at.trim().length > 0
                ? item.updated_at
                : new Date().toISOString(),
          };
        })
    : [];

  if (topLevelDirs.length === 0 || openIssues.length === 0) {
    return buildFallbackSnapshot(cleanOwner, cleanName, fallback, {
      fullName: canonicalFullName,
      url: canonicalUrl,
      description,
      defaultBranch,
      language,
      stars,
      topLevelDirs,
      workflowFiles,
    });
  }

  return GitHubRepoSnapshotSchema.parse({
    owner: cleanOwner,
    name: cleanName,
    fullName: canonicalFullName,
    url: canonicalUrl,
    description,
    defaultBranch,
    language,
    stars,
    topLevelDirs,
    workflowFiles,
    openIssues,
    source: "live_github",
  });
}

export function buildDraftPrExportUrl(
  repoUrl: string,
  branchName: string,
  title: string,
  body: string,
): string {
  const cleanRepoUrl = repoUrl.replace(/\/+$/, "");
  const params = new URLSearchParams({
    quick_pull: "1",
    title,
    body,
  });
  return `${cleanRepoUrl}/compare/main...${encodeURIComponent(branchName)}?${params.toString()}`;
}
