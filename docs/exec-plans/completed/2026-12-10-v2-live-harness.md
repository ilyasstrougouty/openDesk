# Plan: OpenDesk v2 — Live Harness, Persistence & Guided Mode

- **Status:** Completed
- **Owner:** Team / Agents
- **Spec:** `docs/product-specs/core-user-journey.md`

## Goal
Upgrade OpenDesk from a playable v1 prototype to a persistent, live-execution harness: atomic local JSON persistence (`TD-002`) with live Activity Heatmap updates on PR export, a real sandbox & headless Codex CLI runner adapter (`src/harness/runtime/codex-runner.ts`), real GitHub Draft PR export support, and a Guided Learning Mode patch editor in Stage 2 (Green).

## Steps
- [x] **Local Persistence (`TD-002`):** Add atomic `.opendesk-data/` JSON store (`src/lib/json-store.ts`) with `OPENDESK_DATA_DIR` test isolation, persist Desks, Missions, Workbench sessions, and Profile activity, and auto-update the Activity Heatmap when a PR is exported.
- [x] **Real Sandbox & Headless Codex Runner:** Implement `detectHarnessRuntime()`, `cloneOrUpdateSandbox()`, `runSandboxCommand()`, `enforceLockedTestFile()`, and `runHeadlessCodexThread()` plus `GET /api/harness/status`.
- [x] **GitHub Draft PR Export:** Support real GitHub Draft PR creation when `GITHUB_PAT_TOKEN` is configured, with a pre-filled GitHub PR link + Verification Receipt fallback.
- [x] **Guided Learning Mode (Stage 2):** Add `Supervised Codex` vs `Guided Editor` toggle in `MissionWorkbench.tsx` with locked-test tamper guard and live check re-runs.
- [x] Verify end-to-end with `npm run verify`.

## Decision Log
- 2026-12-10: Chose zero-dependency atomic JSON persistence under `.opendesk-data/` (gitignored, overridable via `OPENDESK_DATA_DIR` for Vitest) to avoid native C++ build friction on Windows while delivering durable cross-restart state.

## Verification Evidence
- Pending implementation.
