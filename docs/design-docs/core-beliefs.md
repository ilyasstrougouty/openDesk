# Core Beliefs ("Golden Principles")

Agent-first operating principles for `opendesk`. Whenever a rule here is violated repeatedly, encode it as an automated check in `scripts/arch-lint.*` or `tests/`.

1. **Repository as the System of Record:** Decisions, specs, and plans live in versioned Markdown—not ephemeral chat logs.
2. **Progressive Disclosure:** Keep `AGENTS.md` small and route agents to targeted docs rather than overloading context.
3. **Parse, Don't Guess:** Validate external data at system boundaries into strict domain types (`types/`).
4. **Shared Utilities Over Hand-Rolled Duplication:** Prefer centralized, tested helpers over copy-pasted logic across domains.
5. **Strict Layering:** Enforce `types → config → repo → service → runtime → ui` mechanically.
6. **Actionable Errors:** Custom linters and tests should output clear remediation guidance so agents can self-correct.
7. **Continuous Doc-Gardening:** Keep docs synchronized with code; stale documentation is treated as a bug.
