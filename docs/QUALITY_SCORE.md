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
| `profile` | Planned | — | Spec ready | — | — | Dashboard, activity heatmap, portfolio |
| `desk` | Planned | — | Spec ready | — | — | Dynamic role discovery & orientation |
| `mission` | Planned | — | Spec ready | — | — | 3-step `Red → Green → Verified` workbench |
| `harness` | Planned | — | Design ready | — | — | 4-role Codex SDK pipeline & sandbox gates |
| `github` | Planned | — | Planned | — | — | Octokit repo/issue lookup & Draft PR export |
