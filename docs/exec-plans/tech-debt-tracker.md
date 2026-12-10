# Tech Debt Tracker

Known technical debt, architectural gaps, and cleanup items. Agents and humans should log shortcuts here and burn them down systematically.

| ID | Domain | Severity | Description | Status |
| --- | --- | --- | --- | --- |
| TD-001 | Harness | Medium | Bootstrap Next.js/TypeScript toolchain and implement `scripts/verify.ts`, `scripts/arch-lint.ts`, and `scripts/doc-garden.ts` | Done |
| TD-002 | Persistence | Low | Replace in-memory dev store in `desk-store.ts` / `mission-store.ts` with atomic local JSON persistence (`.opendesk-data/`) | Done |
