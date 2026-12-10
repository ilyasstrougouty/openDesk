# Codex CLI & SDK Reference

Condensed reference for integrating headless Codex into OpenDesk's `harness` domain.

## Key Facts
- **No Codex desktop/web app required:** OpenDesk invokes Codex headlessly from its backend. Users only keep OpenDesk open.
- **Underlying engine:** Codex CLI (`@openai/codex`), invoked programmatically via `@openai/codex-sdk` (TypeScript/Node.js) or `openai-codex` (Python), or directly via `codex exec` for one-off commands.
- **Authentication:** Uses either `OPENAI_API_KEY` or a local `codex login` session.

## TypeScript SDK Pattern (`@openai/codex-sdk`)
```ts
import { Codex } from "@openai/codex-sdk";

const codex = new Codex();
const thread = codex.startThread({
  workingDirectory: "/path/to/isolated-repo-sandbox",
});

const result = await thread.run(
  "Inspect CONTRIBUTING.md and .github/workflows, then write a failing acceptance test for issue #42."
);
```

## How OpenDesk Uses Codex (4-Role Pipeline)
See `docs/design-docs/agent-architecture.md` for full boundary rules:
1. **Scout (Read-Only):** Extract `CONTRIBUTING.md` rules, CI commands, dynamic roles, 30-sec orientation, and issue cards as structured JSON.
2. **Red Tester (Test Files Only):** Write a minimal failing reproduction/acceptance test; harness verifies non-zero test exit before advancing.
3. **Green Solver (Implementation Only — Test File Locked):** Iterate on app code against real linter/test `stdout`/`stderr` (bounded retries) without altering the locked Red test.
4. **Reviewer & Coach (Read-Only):** Audit diff scope against `CONTRIBUTING.md`, generate comprehension walkthrough, and draft the PR body + Verification Receipt.
