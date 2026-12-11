# Plan: OpenDesk Owns the Workspace Gate

- **Status:** Completed
- **Owner:** Coordinator + 2 Subagents (Implementer & Tester)
- **Spec:** `../../product-specs/core-user-journey.md`

## Goal
Provision an OpenDesk-managed local repository workspace with a locked Red QA test and a `.git/hooks/pre-push` guard that blocks direct `git push` to GitHub (`✗ Blocked by OpenDesk: Complete verification at localhost:3000 before pushing to GitHub.`) until all 6 verification gates—locked test untouched, diff scope hygiene, formatter/linter, existing test suite, locked acceptance test, and 2 diff-grounded code-review questions—pass for that exact Git revision. Present Screen 4 (`LocalWorkbench.tsx`) as 3 dead-simple steps in the Editorial Ink & Crimson Studio daylight design system with Senior Mentor Hints on failure.

## Steps
- [x] Define execution plan and shared contract
- [x] Implement workspace gate types, store, runtime (`pre-push` hook, diff, tamper check, CI, Senior Mentor Hints, 2 review Qs, push), API route, and Screen 4 `LocalWorkbench.tsx` (Implementer Agent)
- [x] Author thorough unit, git-hook, tamper-detection, review-gate, and route tests in `tests/workspace-gate.test.ts` (Tester Agent)
- [x] Verify with `npm run verify` (`typecheck`, `lint`, `arch-lint`, `vitest`, `doc-garden`)

## Decision Log
- 2026-12-11: Keep explicit user interaction for GitHub push and bind `.git/hooks/pre-push` approval strictly to the verified commit SHA + clean working tree so post-approval edits or unverified commits are blocked again.
- 2026-12-11: Auto-commit saved IDE edits during `verify` (when locked QA test is untouched) so students never need to run `git add` or `git commit` manually and `git archive` CI runs against an exact tree.
- 2026-12-11: Split work across two specialized subagents (`Workspace Gate Implementer` on `src/` and `Workspace Gate Tester` on `tests/workspace-gate.test.ts`), reading only `AGENTS.md` and relevant `docs/`.

## Verification Evidence
- `npm run verify` passed all 5 harness gates (`typecheck`, `lint`, `arch-lint` across 46 source files with 0 violations, `vitest` with 8/8 suites and 44/44 passing tests including all 6 end-to-end Git bare-remote + `pre-push` hook + Next.js route tests in `tests/workspace-gate.test.ts`, and `doc-garden` across 25 markdown files).
