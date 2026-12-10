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

## How OpenDesk Uses Codex
1. **Repo Recon & Dynamic Role Discovery:** Spawn a read-only thread in the cloned repo to extract `CONTRIBUTING.md` rules, CI commands, and relevant roles as structured JSON.
2. **Red Phase (Failing Test):** Spawn a sandboxed thread to write a minimal failing test reproducing the selected issue.
3. **Green Phase (Verification Loop):** Run the repo's real linter/tests, capture `stdout`/`stderr`, and feed failures back into the Codex thread for bounded retries (e.g., max 3–5 attempts) until all checks pass.
