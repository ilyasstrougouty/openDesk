import type { CuratedRepo, Desk, EnrollDeskInput } from "@/desk/types";

const CURATED_REPOS: readonly CuratedRepo[] = [
  {
    id: "repo-opendesk",
    owner: "ilyasstrougouty",
    name: "openDesk",
    fullName: "ilyasstrougouty/openDesk",
    url: "https://github.com/ilyasstrougouty/openDesk",
    description:
      "Verified, agentic contribution harness for open source with scoped Codex pipelines and deterministic CI gates.",
    language: "TypeScript",
    stars: "1.2k",
    orientationSummary:
      "Strict unidirectional domain layering (types -> config -> repo -> service -> runtime -> ui) enforced by scripts/arch-lint.ts. Every PR must pass npm run verify.",
    houseRules: [
      "Run `npm run verify` (typecheck, eslint, arch-lint, vitest) before opening a PR.",
      "Never import upward across domain layers or cross-import another domain's repo/.",
      "Write a failing Red acceptance test before modifying implementation code.",
    ],
    roles: [
      {
        id: "opendesk-ai-engineer",
        title: "AI Engineer",
        slug: "ai-engineer",
        accent: "teal",
        territoryPaths: ["src/harness/", "src/mission/", "scripts/"],
        issueCount: 7,
        summary:
          "Own the Red -> Green -> Verified Codex loop, eval runners, and sandboxed verification gates.",
      },
      {
        id: "opendesk-frontend",
        title: "Frontend Engineer",
        slug: "frontend-engineer",
        accent: "sky",
        territoryPaths: ["src/app/", "src/profile/ui/", "src/desk/ui/"],
        issueCount: 5,
        summary:
          "Craft high-clarity Solid Glass surfaces, 3D desk entry interactions, and zero-CLS dashboard views.",
      },
      {
        id: "opendesk-qa",
        title: "QA & Harness Engineer",
        slug: "qa-harness-engineer",
        accent: "emerald",
        territoryPaths: ["tests/", "scripts/arch-lint.ts", "scripts/verify.ts"],
        issueCount: 4,
        summary:
          "Harden mechanical linters, deterministic test fixtures, and regression suites across domains.",
      },
    ],
  },
  {
    id: "repo-codex",
    owner: "openai",
    name: "codex",
    fullName: "openai/codex",
    url: "https://github.com/openai/codex",
    description:
      "Lightweight coding agent that runs in your terminal with sandboxed command execution and patch workflows.",
    language: "Rust",
    stars: "38.4k",
    orientationSummary:
      "Multi-crate Rust workspace (`codex-rs/`) plus TypeScript CLI wrapper. Sandboxed execution policies live under `codex-rs/core/src/seatbelt.rs` and `landlock.rs`.",
    houseRules: [
      "Run `cargo test --workspace` and `cargo clippy --all-targets` before submitting.",
      "Keep sandbox approval policies fail-closed; never weaken default network restrictions.",
      "Include snapshot tests for any CLI output or diff rendering change.",
    ],
    roles: [
      {
        id: "codex-ai-engineer",
        title: "AI Engineer",
        slug: "ai-engineer",
        accent: "teal",
        territoryPaths: ["codex-rs/core/", "codex-rs/exec/", "codex-rs/mcp-server/"],
        issueCount: 14,
        summary:
          "Improve tool-calling loops, context compaction, and headless SDK session orchestration.",
      },
      {
        id: "codex-systems",
        title: "Systems & Sandbox",
        slug: "systems-sandbox",
        accent: "amber",
        territoryPaths: ["codex-rs/linux-sandbox/", "codex-rs/core/src/seatbelt.rs"],
        issueCount: 9,
        summary:
          "Maintain OS-level filesystem and network sandboxing across macOS Seatbelt and Linux Landlock.",
      },
      {
        id: "codex-cli",
        title: "CLI & TUI Engineer",
        slug: "cli-tui-engineer",
        accent: "sky",
        territoryPaths: ["codex-rs/tui/", "codex-cli/"],
        issueCount: 11,
        summary:
          "Refine streaming terminal rendering, keybindings, and diff approval ergonomics.",
      },
    ],
  },
  {
    id: "repo-nextjs",
    owner: "vercel",
    name: "next.js",
    fullName: "vercel/next.js",
    url: "https://github.com/vercel/next.js",
    description:
      "The React Framework for the Web — App Router, Server Components, Turbopack, and production bundling.",
    language: "TypeScript",
    stars: "131k",
    orientationSummary:
      "Monorepo managed with pnpm (`packages/next/`, `turbopack/`). App Router runtime lives in `packages/next/src/server/app-render/` with e2e fixtures under `test/e2e/`.",
    houseRules: [
      "Add an isolated reproduction under `test/e2e/` or `test/development/` for every bug fix.",
      "Run `pnpm lint` and targeted `pnpm test-dev` before pushing.",
      "Avoid breaking changes to public `next/*` exports without an RFC note.",
    ],
    roles: [
      {
        id: "nextjs-frontend",
        title: "Frontend & Router",
        slug: "frontend-router",
        accent: "sky",
        territoryPaths: ["packages/next/src/client/", "packages/next/src/shared/"],
        issueCount: 19,
        summary:
          "Work on App Router navigation transitions, prefetching, and client hydration boundaries.",
      },
      {
        id: "nextjs-runtime",
        title: "Backend & Runtime",
        slug: "backend-runtime",
        accent: "teal",
        territoryPaths: ["packages/next/src/server/", "packages/next/src/build/"],
        issueCount: 16,
        summary:
          "Fix Route Handlers, Server Actions streaming, and incremental cache invalidation.",
      },
      {
        id: "nextjs-qa",
        title: "QA & Bug Fixer",
        slug: "qa-bug-fixer",
        accent: "emerald",
        territoryPaths: ["test/e2e/", "test/integration/", "test/unit/"],
        issueCount: 12,
        summary:
          "Stabilize flaky integration fixtures and convert user issue repros into deterministic tests.",
      },
    ],
  },
  {
    id: "repo-transformers",
    owner: "huggingface",
    name: "transformers",
    fullName: "huggingface/transformers",
    url: "https://github.com/huggingface/transformers",
    description:
      "State-of-the-art Machine Learning for PyTorch, TensorFlow, and JAX with modular model architectures.",
    language: "Python",
    stars: "143k",
    orientationSummary:
      "Each model lives in a self-contained directory under `src/transformers/models/<arch>/`. Shared tokenization, pipelines, and Trainer loops live under `src/transformers/`.",
    houseRules: [
      "Run `make style` and `make quality` (ruff format + lint) before opening a PR.",
      "Run `pytest tests/models/<arch>/` and verify slow-test markers are respected.",
      "Keep model files modular and avoid introducing cross-model private imports.",
    ],
    roles: [
      {
        id: "transformers-data-scientist",
        title: "Data Scientist",
        slug: "data-scientist",
        accent: "amber",
        territoryPaths: ["src/transformers/models/", "src/transformers/trainer.py", "tests/models/"],
        issueCount: 18,
        summary:
          "Debug attention masks, numerical stability, tokenization edge cases, and training schedulers.",
      },
      {
        id: "transformers-ai-engineer",
        title: "AI Engineer",
        slug: "ai-engineer",
        accent: "teal",
        territoryPaths: ["src/transformers/generation/", "src/transformers/pipelines/"],
        issueCount: 15,
        summary:
          "Optimize KV-cache decoding, structured generation strategies, and inference pipelines.",
      },
      {
        id: "transformers-eval",
        title: "Test & Eval Engineer",
        slug: "test-eval-engineer",
        accent: "emerald",
        territoryPaths: ["tests/generation/", "tests/pipelines/", "utils/check_repo.py"],
        issueCount: 10,
        summary:
          "Harden model equivalence checks, fast CI suites, and quantization regression tests.",
      },
    ],
  },
];

const INITIAL_DESKS: readonly Desk[] = [
  {
    id: "desk-opendesk-ai-engineer",
    repoFullName: "ilyasstrougouty/openDesk",
    repoUrl: "https://github.com/ilyasstrougouty/openDesk",
    roleTitle: "AI Engineer",
    roleSlug: "ai-engineer",
    accent: "teal",
    status: "active",
    verifiedPrCount: 4,
    completedMissions: 2,
    totalMissions: 5,
    orientationSummary:
      "Strict unidirectional domain layering (types -> config -> repo -> service -> runtime -> ui) enforced by scripts/arch-lint.ts. Every PR must pass npm run verify.",
    territoryPaths: ["src/harness/", "src/mission/", "scripts/"],
    houseRules: [
      "Run `npm run verify` (typecheck, eslint, arch-lint, vitest) before opening a PR.",
      "Never import upward across domain layers or cross-import another domain's repo/.",
      "Write a failing Red acceptance test before modifying implementation code.",
    ],
    enrolledAt: "2026-03-18T14:20:00.000Z",
  },
  {
    id: "desk-transformers-data-scientist",
    repoFullName: "huggingface/transformers",
    repoUrl: "https://github.com/huggingface/transformers",
    roleTitle: "Data Scientist",
    roleSlug: "data-scientist",
    accent: "amber",
    status: "ready",
    verifiedPrCount: 2,
    completedMissions: 1,
    totalMissions: 4,
    orientationSummary:
      "Each model lives in a self-contained directory under `src/transformers/models/<arch>/`. Shared tokenization, pipelines, and Trainer loops live under `src/transformers/`.",
    territoryPaths: ["src/transformers/models/", "src/transformers/trainer.py", "tests/models/"],
    houseRules: [
      "Run `make style` and `make quality` (ruff format + lint) before opening a PR.",
      "Run `pytest tests/models/<arch>/` and verify slow-test markers are respected.",
      "Keep model files modular and avoid introducing cross-model private imports.",
    ],
    enrolledAt: "2026-03-29T09:45:00.000Z",
  },
];

interface DeskGlobalState {
  desks: Desk[];
}

const GLOBAL_DESK_STORE_KEY = "__opendesk_desk_store_v1__";

function getStoreState(): DeskGlobalState {
  const globalObj = globalThis as typeof globalThis & {
    [GLOBAL_DESK_STORE_KEY]?: DeskGlobalState;
  };
  if (!globalObj[GLOBAL_DESK_STORE_KEY]) {
    globalObj[GLOBAL_DESK_STORE_KEY] = {
      desks: INITIAL_DESKS.map((desk) => ({
        ...desk,
        territoryPaths: [...desk.territoryPaths],
        houseRules: [...desk.houseRules],
      })),
    };
  }
  return globalObj[GLOBAL_DESK_STORE_KEY];
}

function cloneDesk(desk: Desk): Desk {
  return {
    ...desk,
    territoryPaths: [...desk.territoryPaths],
    houseRules: [...desk.houseRules],
  };
}

export function readCuratedRepos(): CuratedRepo[] {
  return CURATED_REPOS.map((repo) => ({
    ...repo,
    houseRules: [...repo.houseRules],
    roles: repo.roles.map((role) => ({
      ...role,
      territoryPaths: [...role.territoryPaths],
    })),
  }));
}

export function findCuratedRepoByFullName(fullName: string): CuratedRepo | null {
  const target = fullName.trim().toLowerCase();
  const found = CURATED_REPOS.find((repo) => repo.fullName.toLowerCase() === target);
  if (!found) return null;
  return {
    ...found,
    houseRules: [...found.houseRules],
    roles: found.roles.map((role) => ({
      ...role,
      territoryPaths: [...role.territoryPaths],
    })),
  };
}

export function readDesks(): Desk[] {
  return getStoreState().desks.map(cloneDesk);
}

export function upsertDesk(input: EnrollDeskInput): Desk {
  const state = getStoreState();
  const existing = state.desks.find(
    (desk) =>
      desk.repoFullName.toLowerCase() === input.repoFullName.toLowerCase() &&
      desk.roleSlug.toLowerCase() === input.roleSlug.toLowerCase(),
  );
  if (existing) {
    return cloneDesk(existing);
  }

  const repoSlug = input.repoFullName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const id = `desk-${repoSlug}-${input.roleSlug}`;

  const created: Desk = {
    id,
    repoFullName: input.repoFullName,
    repoUrl: input.repoUrl,
    roleTitle: input.roleTitle,
    roleSlug: input.roleSlug,
    accent: input.accent,
    status: state.desks.length === 0 ? "active" : "ready",
    verifiedPrCount: 0,
    completedMissions: 0,
    totalMissions: 3,
    orientationSummary: input.orientationSummary,
    territoryPaths: [...input.territoryPaths],
    houseRules: [...input.houseRules],
    enrolledAt: new Date().toISOString(),
  };

  state.desks.unshift(created);
  return cloneDesk(created);
}

export function deleteDesk(id: string): boolean {
  const state = getStoreState();
  const idx = state.desks.findIndex((desk) => desk.id === id);
  if (idx === -1) return false;
  state.desks.splice(idx, 1);
  return true;
}
