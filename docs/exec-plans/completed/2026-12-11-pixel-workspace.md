# Pixel workspace landing

- Status: Completed
- Owner: Codex

## Goal

Replace the landing preview with the reference's pixel workspace and an interactive robot. Keep repository scanning, studio entry, and navigation available.

## Steps

- [x] Generate and integrate the desk art.
- [x] Build and check pointer, keyboard, touch, and reduced-motion interactions.
- [x] Verify the landing and run the repository harness.

## Decision log

- Keep the text, controls, eyes, and speech bubble in the page. Use the illustration for the desk scene.

## Verification evidence

- Chrome at 1536 and 390 pixels confirmed the robot is centered and the page has no horizontal overflow. Pointer tracking, hover and leave, touch tap, keyboard activation, reduced motion, guide opening, and repository scanner navigation worked.
- The verification harness passed all 44 tests.
