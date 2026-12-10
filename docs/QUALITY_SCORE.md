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
| `profile` | Clean (`arch-lint` ✓) | Unit + Persistence ✓ | Spec ready | Solid | A | Dashboard, Role-filterable heatmap, live PR activity persistence |
| `desk` | Clean (`arch-lint` ✓) | Unit + Persistence ✓ | Spec ready | Solid | A | Sunlit 3D Studio Desk, Role Scanner, persistent Desk enrollment |
| `mission` | Clean (`arch-lint` ✓) | Unit + API ✓ | Spec ready | Solid | A | Screen 4 `Red → Green → Verified` workbench, Guided Editor, PR Lock |
| `harness` | Clean (`arch-lint` ✓) | Unit + API ✓ | Design ready | Solid | A | Sandbox guard, headless Codex runner, Scout & 4-role pipeline |
| `github` | Clean (`arch-lint` ✓) | Unit ✓ | Spec ready | Solid | A | Live GitHub REST snapshot client + pre-filled Draft PR export |
