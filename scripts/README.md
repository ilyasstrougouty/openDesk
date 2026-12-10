# Harness Scripts (`scripts/`)

Deterministic automation entrypoints used by both humans and coding agents:

- **`verify.*`** — Single entrypoint that runs formatting, linting, typechecking, architectural checks, and tests.
- **`arch-lint.*`** — Mechanically enforces the layering and cross-domain rules in `ARCHITECTURE.md` with clear remediation messages.
- **`doc-garden.*`** — Checks for broken Markdown links, unlisted docs in index files, and drift between `docs/` and `src/`.

<!-- TODO: Implement these scripts once the project's language/runtime is chosen. -->
