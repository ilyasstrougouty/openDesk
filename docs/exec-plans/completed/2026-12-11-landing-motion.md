# Landing page motion

- Status: Completed
- Owner: Codex

## Goal

Give the landing preview a brief entrance and make interaction feedback easier to see. Adapt the reference's pill controls and neutral surfaces to OpenDesk.

## Steps

- [x] Refine landing controls and motion.
- [x] Check the landing preview at desktop and mobile widths and run the verification harness.

## Decision log

- Keep crimson for primary actions and retain the verification colors. Apply the neutral treatment to supporting controls and the sample workspace.

## Verification evidence

- Chrome at 390 and 1366 pixels showed no horizontal overflow. Sample issue selection and guide dismissal worked. Reduced motion disabled the preview entrance.
- The verification harness passed all 44 tests and documentation checks.
