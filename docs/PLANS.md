# Execution Plans (`docs/exec-plans/`)

Complex or multi-step work is tracked as versioned Markdown files in this repository so any human or agent can resume work across sessions without relying on chat history.

## Lifecycle
1. **Create:** Add a new plan in `docs/exec-plans/active/YYYY-MM-DD-<short-name>.md`.
2. **Execute:** Update checkboxes, status, and the decision log as you work.
3. **Complete:** Move the finished plan to `docs/exec-plans/completed/`.
4. **Follow-ups:** Log any deferred cleanup or shortcuts in `docs/exec-plans/tech-debt-tracker.md`.

## Plan Template
```markdown
# Plan: <Title>

- **Status:** Active | Blocked | Completed
- **Owner:** <Human or Agent>
- **Spec:** `docs/product-specs/<spec>.md` (if applicable)

## Goal
What "done" looks like in 2–3 sentences.

## Steps
- [ ] Step 1
- [ ] Step 2
- [ ] Verify with `<verify-cmd>`

## Decision Log
- YYYY-MM-DD: <Decision made and why>

## Verification Evidence
- Tests/checks run and observed outcomes.
```
