# Agent Architecture

- **Status:** Active
- **Last Verified:** 2026-12-10

Defines the two multi-agent patterns used in OpenDesk:
1. **Runtime Agents (Inside OpenDesk's Codex Harness):** How OpenDesk splits OSS issue solving across role-scoped Codex threads.
2. **Build-Time Agents (Developing OpenDesk):** How coding agents collaborate safely inside this repository.

---

## 1. Runtime Architecture: The 4-Role Pipeline (Inside `src/harness/`)

Never let a single agent write the test, write the fix, and grade itself—when a single generalist agent struggles, it is tempted to weaken or delete its own test ("reward hacking").

Instead, OpenDesk runs a **deterministic pipeline of 4 narrowly-scoped Codex roles**, separated by mechanical harness gates:

```text
[1. Scout] ──► [2. Red Tester] ──(must fail!)──► [3. Green Solver] ──(must pass!)──► [4. Reviewer / Coach]
(Read-Only)    (Test-Files Only)                 (Impl Only; Test Locked)            (Read-Only + PR Export)
```

| Role | Sandbox Permissions | Input | Output & Mechanical Gate |
| --- | --- | --- | --- |
| **1. Scout (Recon)** | **Read-only** | Cloned repo, `CONTRIBUTING.md`, CI workflows, open issues | Structured JSON: dynamic Roles, 30-sec Orientation, CI commands, Issue cards + 2–4 file blast radius |
| **2. Red Tester (Spec)** | **Write to test files only** | Issue description + target files | New reproduction/acceptance test. **Gate:** Harness runs test suite and confirms the new test **fails** for the expected reason |
| **3. Green Solver (Developer)** | **Write to non-test files** *(Red test file is locked/restored if touched)* | Failing test output + target files + linter/test stderr | Iterative code patch (`Attempt 1..N`). **Gate:** Repo linter, existing tests, and locked Red test all pass |
| **4. Reviewer & Coach** | **Read-only** | Final clean `git diff` + `CONTRIBUTING.md` + `PULL_REQUEST_TEMPLATE.md` | Checks diff scope hygiene, writes plain-English walkthrough / comprehension questions, drafts PR body + Verification Receipt |

### Why This Works Better Than "Free-Form Chatting Agents"
- **Zero reward-hacking:** Because the Developer (`Green Solver`) cannot edit the Tester's (`Red Tester`) locked test file, passing CI proves the bug is genuinely fixed.
- **Lower token cost & faster runs:** Each thread gets a small, focused prompt instead of carrying 50 turns of noisy back-and-forth agent conversation.
- **Deterministic handoffs:** Real shell exit codes (linters/tests)—not LLM opinions—decide whether Stage 2 advances to Stage 3.

---

## 2. Build-Time Architecture: Developing OpenDesk With Agents

When using coding agents (e.g., Antigravity subagents or `/teamwork`) to build OpenDesk itself:

1. **Architect / Coordinator (1 Agent or Human + Lead Agent):**
   - Defines shared `types/` schemas and updates the active plan in `docs/exec-plans/active/` first so workers share an exact contract.
2. **Scoped Domain Developers (1–2 Parallel Builders):**
   - **Frontend / 3D Developer:** Owns Screen 0 (`Three.js` Desk) and `ui/` components (`profile`, `desk`, `mission`).
   - **Backend / Harness Developer:** Owns `harness/` (`@openai/codex-sdk` runner + sandboxes), `github/` (Octokit), and `repo → service → runtime` layers.
   - Because `ARCHITECTURE.md` enforces strict domain boundaries, builders never step on the same files.
3. **Verifier / Tester & Doc-Gardener (1 Agent):**
   - Writes Vitest unit/integration tests and structural `arch-lint` rules, runs `npm run verify` + `npm run doc-garden`, and verifies edge cases independently of the builder who wrote the feature.
