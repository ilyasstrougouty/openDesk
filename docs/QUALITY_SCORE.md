# Quality Score

Tracks the engineering health of each domain and architectural layer over time. Update this file during reviews and doc-gardening passes.

## Grading Rubric
- **A:** Clean layering, strong test coverage, zero known critical debt, docs up to date.
- **B:** Minor gaps in tests or docs; boundaries respected.
- **C:** Notable tech debt or missing automated checks; tracked in `docs/exec-plans/tech-debt-tracker.md`.
- **D:** Architectural violations or unreliable behavior; prioritize remediation.

## Domain Scorecard

| Domain | Architecture | Tests | Docs | Reliability | Grade | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `profile` | Clean (`arch-lint` ✓) | Unit ✓ | Spec ready | Solid | B | Dashboard, Role-filterable heatmap, deterministic store |
| `desk` | Clean (`arch-lint` ✓) | Unit ✓ | Spec ready | Solid | B | 3D Desk intro, Role Scanner, Desk enrollment API |
| `mission` | Clean (`arch-lint` ✓) | Unit ✓ | Spec ready | Solid | B | Seeded active/completed missions; Workbench UI in Milestone 3 |
| `harness` | Planned | — | Design ready | — | — | 4-role Codex SDK pipeline & sandbox gates (Milestone 2–3) |
| `github` | Planned | — | Planned | — | — | Octokit repo/issue lookup & Draft PR export (Milestone 2–3) |
