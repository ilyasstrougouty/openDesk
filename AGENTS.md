# AGENTS.md

This file is a map, not a manual. Keep it short (~100 lines) and put deeper truth in `docs/`.

## Core Operating Principles
- **Humans steer, agents execute.** Treat `docs/` and code as the single system of record.
- **Progressive disclosure:** Read only the docs relevant to your current task using the map below.
- **Small, verifiable changes:** Every change must pass the verification harness before completion.
- **Fix the harness, not just the symptom:** If you hit a recurring mistake or ambiguity, update the relevant doc, test, or linter rule so future sessions don't repeat it.
- **Plans are repo artifacts:** For non-trivial or multi-step work, create or update an execution plan in `docs/exec-plans/active/` (see `docs/PLANS.md`).

## Essential Commands
<!-- TODO: Replace placeholders once the tech stack is chosen -->
- **Install:** `<install-cmd>`
- **Dev / Run:** `<dev-cmd>`
- **Verify all (lint + typecheck + arch-lint + tests):** `<verify-cmd>`
- **Doc gardening check:** `<doc-garden-cmd>`

## Architecture Rules (Summary)
Code inside each domain in `src/` follows strict unidirectional layering:
`types → config → repo → service → runtime → ui`

Never import upward across layers. See `ARCHITECTURE.md` for full boundary rules.

## Documentation Map
Read only what applies to your task:
- **System map & layer rules:** `ARCHITECTURE.md`
- **Core engineering beliefs ("golden principles"):** `docs/design-docs/core-beliefs.md`
- **Design docs catalog:** `docs/design-docs/index.md`
- **Product specs catalog:** `docs/product-specs/index.md`
- **Product intuition & UX priorities:** `docs/PRODUCT_SENSE.md`
- **Design system & frontend rules:** `docs/DESIGN.md`, `docs/FRONTEND.md`
- **Execution plan conventions:** `docs/PLANS.md`
- **Active plans & tech debt:** `docs/exec-plans/active/`, `docs/exec-plans/tech-debt-tracker.md`
- **Quality, reliability & security:** `docs/QUALITY_SCORE.md`, `docs/RELIABILITY.md`, `docs/SECURITY.md`
- **External API/SDK references:** `docs/references/README.md`
- **Harness scripts:** `scripts/README.md`
