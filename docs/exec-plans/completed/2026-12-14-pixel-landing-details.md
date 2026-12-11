# Pixel landing details

- Status: Completed
- Owner: Codex

## Goal

Fit the three feature cards in the first view on typical desktop screens. Match the reference's scanner corners, screen glare, and robot expression marks.

## Steps

- [x] Adjust the layout, scanner, and robot.
- [x] Check desktop, mobile, and reduced motion in Chrome and run the verification harness.

## Verification evidence

- Chrome fit all three cards without scrolling at 1280 × 720, 1366 × 768, 1536 × 856, and 1920 × 1080. Mobile kept vertical scrolling.
- Observed both timed expressions and confirmed reduced motion suppresses expression marks while keeping hover speech.
- All 44 tests passed in the verification harness.
