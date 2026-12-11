# Harness Scripts (`scripts/`)

Deterministic TypeScript automation entrypoints used by both humans and coding agents (invoked via `npm run ...`):

- **`scripts/verify.ts` (`npm run verify`)** â€” Single verification gate checking source UTF-8 encoding and running ESLint, `tsc --noEmit`, `arch-lint.ts`, and Vitest (`npm test`).
- **`scripts/arch-lint.ts` (`npm run arch-lint`)** â€” Mechanically enforces the strict domain layering (`types â†’ config â†’ repo â†’ service â†’ runtime â†’ ui`) and cross-domain boundary rules in `ARCHITECTURE.md` with actionable remediation messages.
- **`scripts/doc-garden.ts` (`npm run doc-garden`)** â€” Scans `AGENTS.md`, `ARCHITECTURE.md`, and `docs/` for broken Markdown links, unlisted documents in index catalogs, and domain drift between `docs/` and `src/`.
