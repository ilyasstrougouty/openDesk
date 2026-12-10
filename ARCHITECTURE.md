# Architecture

High-level map of `opendesk`: tech stack, system domains, agent pipeline, dependency boundaries, and data flow.

## System Overview
OpenDesk is a verified, agentic contribution harness for Open Source. A Next.js web UI (opening with a Three.js 3D Desk scene) connects to OpenDesk's TypeScript backend, which orchestrates **headless Codex** (`@openai/codex-sdk` / `@openai/codex` CLI) inside isolated repository sandboxes. OpenDesk ingests a repo's `CONTRIBUTING.md`, CI workflows, and open issues, discovers dynamic roles, runs a Red → Green → Verified feedback loop against the repo's real linters and test suites, and unlocks PR creation on GitHub only after all local verification gates pass.

## Tech Stack (v1)
- **Web Framework:** Next.js (App Router) + React + TypeScript
- **UI & Design System:** Tailwind CSS v4 + `shadcn/ui` + **Solid Glass** (`deeplethe/solid-glass`) + Geist / Geist Mono
- **3D Entry Scene (Screen 0):** Three.js via `@react-three/fiber` + `@react-three/drei`
- **Agent Engine:** `@openai/codex-sdk` (spawning headless `@openai/codex` threads)
- **GitHub Integration:** Octokit (`@octokit/rest`) / GitHub API
- **Persistence (v1):** Local SQLite (or typed JSON store) for Desks, Missions, and Activity Heatmap
- **Verification Harness:** TypeScript (`tsc --noEmit`), ESLint, Vitest, and custom `scripts/arch-lint.ts` + `scripts/doc-garden.ts`

## High-Level Data Flow
```text
OpenDesk UI (Next.js + Three.js Screen 0)
      │  REST / streaming events (live logs, pipeline state)
      ▼
OpenDesk Backend (Next.js Route Handlers + Domain Services)
      ├── GitHub integration (repo metadata, issues, fork/branch, draft PR)
      ├── Codex harness (@openai/codex-sdk spawning scoped Codex threads)
      └── Isolated Repo Sandbox (cloned repo + real lint/test execution)
            ├── 1. Scout (Read-Only): scan CONTRIBUTING.md, CI configs, dynamic roles
            ├── 2. Red Tester (Test-Only): generate & verify failing acceptance test
            ├── 3. Green Solver (Impl-Only): fix code against locked test + real CI loop
            └── 4. Verified Gate: deterministic checks + Reviewer summary → unlock PR
```

## Domain Map
List each bounded domain under `src/<domain>/` (with thin Next.js route/page entrypoints in `src/app/`):

| Domain | Responsibility | Owner / Status |
| --- | --- | --- |
| `profile` | User dashboard, activity heatmap history, verified OSS portfolio | Planned |
| `desk` | Repo scanning, dynamic role discovery, Desk (`Role @ Repo`) lifecycle, project orientation | Planned |
| `mission` | Issue selection, section deep-dive, 3-step pipeline state (`Red → Green → Verified`) | Planned |
| `harness` | Scoped Codex SDK agents, isolated sandbox management, automated lint/test verification loop | Planned |
| `github` | GitHub API boundary for repo lookup, issues, PR templates, fork/branch/PR creation | Planned |

## Strict Layering Rules
Within each domain (`src/<domain>/`), dependencies may only flow **downward** (from right to left in the order below):

```text
types → config → repo → service → runtime → ui
```

| Layer | Allowed Imports | Responsibility |
| --- | --- | --- |
| `types/` | Standard library / schema primitives (e.g., `zod`) only | Domain types, DTOs, validation schemas |
| `config/` | `types/` | Configuration parsing, constants, feature flags |
| `repo/` | `types/`, `config/` | Persistence, external storage, database/file I/O |
| `service/` | `types/`, `config/`, `repo/` | Pure business logic and domain rules |
| `runtime/` | `types/`, `config/`, `repo/`, `service/` | Process wiring, API handlers, background workers, Codex/sandbox runners |
| `ui/` | `types/`, `config/`, `service/`, `runtime/` | React views, Three.js canvas components, user interaction |

### Cross-Domain Rules
- Domains communicate only through explicit public interfaces (never deep-import another domain's `repo/` or internal files).
- Next.js `src/app/` routes act purely as thin composition entrypoints delegating to domain `ui/` and `runtime/` layers.
- Shared cross-cutting concerns (logging, telemetry, auth) enter through explicit providers/interfaces.

## Mechanical Enforcement
- Layer and import rules are checked automatically via `scripts/arch-lint.ts` as part of `npm run verify`.
- When a rule is violated, the linter error must explain **what failed** and **how to fix it**.
