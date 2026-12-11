# Plan: First-use repository journey

- **Status:** Completed
- **Owner:** Agents

## Goal
A new workspace begins empty. Choosing a repository and role opens its desk so the user can select an issue and follow the mission workflow.

## Steps
- [x] Replace seeded personal history with empty defaults and update fixtures.
- [x] Guide first-time users through repo selection and open enrolled desks directly.
- [x] Back up current local demo progress and reset this workspace.
- [x] Verify the harness and Chrome journey.

## Decision Log
- 2026-12-10: Preserve existing local progress in a timestamped backup before resetting the requested workspace.

## Verification Evidence
- Chrome checked clean onboarding, distinct live repo scans, working briefs, and mission entry. Independent user agent found and repaired UTF-8 loading failure. Source encoding is now checked by the harness.
- Previous progress and review test data were backed up in temporary folders before resetting the workspace.
- 2026-12-11: Fix the recon API envelope mismatch and replace fixed custom-scan roles with repository evidence.
- Final verification passed all 38 tests, lint, types, architecture and doc gardening. Browser retest reached Codex desk and mission after independent review.
