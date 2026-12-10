# Harness Scripts (`scripts/`)

Deterministic TypeScript automation entrypoints used by both humans and coding agents (invoked via `npm run ...`):

- **`scripts/verify.ts` (`npm run verify`)** — Single verification gate running ESLint, `tsc --noEmit`, `arch-lint.ts`, and Vitest (`npm test`).
- **`scripts/arch-lint.ts` (`npm run arch-lint`)** — Mechanically enforces the strict domain layering (`types → config → repo → service → runtime → ui`) and cross-domain boundary rules in `ARCHITECTURE.md` with actionable remediation messages.
- **`scripts/doc-garden.ts` (`npm run doc-garden`)** — Scans `AGENTS.md`, `ARCHITECTURE.md`, and `docs/` for broken Markdown links, unlisted documents in index catalogs, and domain drift between `docs/` and `src/`.
