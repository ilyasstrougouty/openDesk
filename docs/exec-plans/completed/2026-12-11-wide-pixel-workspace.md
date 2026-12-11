# Full-width pixel workspace

- Status: Completed
- Owner: Codex

## Goal

Bring the desk artwork close to both edges at standard desktop widths while preserving prop proportions, the robot interaction, and first-view visibility of the feature cards.

## Steps

- [x] Generate a wider composition and align the robot overlay.
- [x] Check the layout and robot in Chrome and run the verification harness.

## Verification evidence

- At 1536 × 856, 1366 × 768, 1280 × 720, and 1920 × 1080 Chrome loaded the wide artwork, preserved its intrinsic proportions, and showed all feature cards in the first view. At 390 × 844 Chrome selected the portrait layout's artwork.
- The timed expression, reduced-motion behavior, and hover bubble passed the browser check. The verification harness passed all 44 tests.
