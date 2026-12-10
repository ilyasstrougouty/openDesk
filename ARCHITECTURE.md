# Architecture

High-level map of `opendesk`: system domains, dependency boundaries, and data flow.

## System Overview
OpenDesk is a verified, agentic contribution harness for Open Source. A web UI connects to an OpenDesk backend that orchestrates **headless Codex** (`@openai/codex-sdk` / `@openai/codex` CLI) inside isolated repository sandboxes. OpenDesk ingests a repo's `CONTRIBUTING.md`, CI workflows, and open issues, discovers dynamic roles, runs a Red → Green → Verified feedback loop against the repo's real linters and test suites, and unlocks PR creation on GitHub only after all local verification gates pass.

## High-Level Data Flow
```text
OpenDesk UI (Browser)
      │  REST / streaming events (live logs, pipeline state)
      ▼
OpenDesk Backend
      ├── GitHub integration (repo metadata, issues, fork/branch, draft PR)
      ├── Codex harness (@openai/codex-sdk spawning headless Codex threads)
      └── Isolated Repo Sandbox (cloned repo + real lint/test execution)
            ├── 1. Recon: scan CONTRIBUTING.md, CI configs, detect dynamic roles
            ├── 2. Red: generate & run failing acceptance test
            ├── 3. Green: iterative fix + real lint/test feedback loop
            └── 4. Verified Gate: all checks green → unlock PR export
```

## Domain Map
List each bounded domain under `src/<domain>/`:

| Domain | Responsibility | Owner / Status |
| --- | --- | --- |
| `profile` | User dashboard, activity heatmap history, verified OSS portfolio | Planned |
| `desk` | Repo scanning, dynamic role discovery, Desk (`Role @ Repo`) lifecycle, project orientation | Planned |
| `mission` | Issue selection, section deep-dive, 3-step pipeline state (`Red → Green → Verified`) | Planned |
| `harness` | Headless Codex SDK orchestration, isolated sandbox management, automated lint/test verification loop | Planned |
| `github` | GitHub API / CLI boundary for repo lookup, issues, PR templates, fork/branch/PR creation | Planned |

## Strict Layering Rules
Within each domain (`src/<domain>/`), dependencies may only flow **downward** (from right to left in the order below):

```text
types → config → repo → service → runtime → ui
```

| Layer | Allowed Imports | Responsibility |
| --- | --- | --- |
| `types/` | Standard library / schema primitives only | Domain types, DTOs, validation schemas |
| `config/` | `types/` | Configuration parsing, constants, feature flags |
| `repo/` | `types/`, `config/` | Persistence, external storage, database/file I/O |
| `service/` | `types/`, `config/`, `repo/` | Pure business logic and domain rules |
| `runtime/` | `types/`, `config/`, `repo/`, `service/` | Process wiring, API handlers, background workers, Codex/sandbox runners |
| `ui/` | `types/`, `config/`, `service/`, `runtime/` | Views, components, user interaction |

### Cross-Domain Rules
- Domains communicate only through explicit public interfaces (never deep-import another domain's `repo/` or internal files).
- Shared cross-cutting concerns (logging, telemetry, auth) enter through explicit providers/interfaces.

## Mechanical Enforcement
- Layer and import rules should be checked automatically via `scripts/arch-lint.*` as part of the verification harness.
- When a rule is violated, the linter error must explain **what failed** and **how to fix it**.
