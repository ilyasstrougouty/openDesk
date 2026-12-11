import type { CuratedRepo, Desk, EnrollDeskInput } from "@/desk/types";
import { readJsonFile, writeJsonFile } from "@/lib/json-store";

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
          "Build the repository scanner, accessible studio controls, and stable dashboard layouts.",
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
    id: "repo-supabase",
    owner: "supabase",
    name: "supabase",
    fullName: "supabase/supabase",
    url: "https://github.com/supabase/supabase",
    description: "A Postgres development platform with an open-source dashboard.",
    language: "TypeScript",
    stars: "",
    orientationSummary: "Explore the Studio interface in apps/studio and the developer guides in apps/docs.",
    houseRules: ["Review the contribution guide and run the checks for the app you changed."],
    roles: [
      {
        id: "supabase-studio",
        title: "Studio Frontend",
        slug: "studio-frontend",
        accent: "sky",
        territoryPaths: ["apps/studio/", "packages/ui/"],
        summary: "Improve the dashboard that developers use to manage their projects.",
      },
      {
        id: "supabase-docs",
        title: "Documentation",
        slug: "documentation",
        accent: "emerald",
        territoryPaths: ["apps/docs/"],
        summary: "Help developers follow setup guides and use the platform APIs.",
      },
    ],
  },
  {
    id: "repo-tailwindcss",
    owner: "tailwindlabs",
    name: "tailwindcss",
    fullName: "tailwindlabs/tailwindcss",
    url: "https://github.com/tailwindlabs/tailwindcss",
    description: "A utility-first CSS framework with a compiler and build-tool integrations.",
    language: "TypeScript",
    stars: "",
    orientationSummary: "The framework lives in packages/tailwindcss. Separate packages connect it to build tools.",
    houseRules: ["Include a focused regression test when changing the generated CSS."],
    roles: [
      {
        id: "tailwind-compiler",
        title: "Compiler Engineer",
        slug: "compiler-engineer",
        accent: "teal",
        territoryPaths: ["packages/tailwindcss/src/"],
        summary: "Work on utility generation, theme resolution, and CSS output.",
      },
      {
        id: "tailwind-integrations",
        title: "Build Integrations",
        slug: "build-integrations",
        accent: "amber",
        territoryPaths: ["packages/@tailwindcss-vite/", "packages/@tailwindcss-postcss/"],
        summary: "Improve how Tailwind runs in Vite and PostCSS projects.",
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

const DESKS_FILE = "desks.json";

function cloneDesk(desk: Desk): Desk {
  return {
    ...desk,
    territoryPaths: [...desk.territoryPaths],
    houseRules: [...desk.houseRules],
  };
}

function loadDesks(): Desk[] {
  const stored = readJsonFile<Desk[] | null>(DESKS_FILE, null);
  if (Array.isArray(stored)) {
    return stored.map(cloneDesk);
  }
  return [];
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
  return loadDesks();
}

export function upsertDesk(input: EnrollDeskInput): Desk {
  const desks = loadDesks();
  const existing = desks.find(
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
    status: desks.length === 0 ? "active" : "ready",
    verifiedPrCount: 0,
    completedMissions: 0,
    totalMissions: 0,
    orientationSummary: input.orientationSummary,
    territoryPaths: [...input.territoryPaths],
    houseRules: [...input.houseRules],
    enrolledAt: new Date().toISOString(),
  };

  desks.unshift(created);
  writeJsonFile(DESKS_FILE, desks);
  return cloneDesk(created);
}

export function deleteDesk(id: string): boolean {
  const desks = loadDesks();
  const idx = desks.findIndex((desk) => desk.id === id);
  if (idx === -1) return false;
  desks.splice(idx, 1);
  writeJsonFile(DESKS_FILE, desks);
  return true;
}
