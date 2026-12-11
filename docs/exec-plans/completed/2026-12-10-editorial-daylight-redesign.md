# Plan: Editorial Ink & Crimson Studio Redesign (2D Landing + Unified Screens 0–4)

- **Status:** Completed
- **Owner:** Team / Agents
- **Spec:** `docs/product-specs/core-user-journey.md`

## Goal
Remove the 3D WebGL Desk intro and unify the entire OpenDesk application (Screens 0–4) around the crisp 2D **Editorial Ink & Crimson Studio** visual language: warm porcelain paper (`#FDF9F8`), crisp white surfaces (`#FFFFFF`), `1.5px solid #19181B` ink outlines, offset blush frame accents (`#F8BDC7`), crimson brand CTAs (`#D22D44`), and soft mint/blush verification badges.

## Steps
- [x] **Coordinator — Docs & Shared Design Tokens:** Update `docs/DESIGN.md`, `docs/FRONTEND.md`, `ARCHITECTURE.md`, `docs/product-specs/core-user-journey.md`, `src/app/layout.tsx`, and `src/app/globals.css`.
- [x] **Builder A — Screens 0, 1, 2:** Build interactive 2D `LandingHero.tsx` ("Ship Open Source PRs That Actually Merge." + live repo URL input + starter chips + right-hand interactive preview window), restyle `HomeDashboard.tsx` (blush-to-crimson heatmap), `ActivityHeatmap.tsx`, and `RoleScannerDrawer.tsx`, and ensure `vercel/next.js`, `supabase/supabase`, and `tailwindlabs/tailwindcss` are available in curated repos.
- [x] **Builder B — Screens 3 & 4:** Restyle `DeskView.tsx`, `CodebaseMiniMap.tsx`, `MissionWorkbench.tsx`, and `DiffViewer.tsx` into high-contrast daylight paper/ink/crimson/mint with zero leftover dark-only backgrounds.
- [x] **Verifier — Tests, Contrast Audit & `npm run verify`:** Update unit tests for the new 2D landing flow, scan all UI components for stray dark-mode classes, and pass `npm run verify`.

## Decision Log
- 2026-12-10: Removed Three.js 3D Desk intro in favor of an instant-loading, self-explanatory 2D editorial hero with an inline GitHub repo scanner input and live product preview window, carrying the same warm daylight ink-and-crimson aesthetic across every page.

## Verification Evidence
- Full verification passed, including all 34 tests, typecheck, lint, architecture checks, and doc gardening.
- Production build passed. Chrome verified landing and dialogs at five widths from 320 to 1440px with no horizontal overflow.
- Chrome exercised scanning, enrollment, reproduction, failed and successful fix attempts, and comprehension gate unlocking.
- Workbench patches and checks are simulated. Comparison preparation requires the contributor to push a branch.

- 2026-12-10: Exercise the scanner, role enrollment, mission resume, and verification gates in Chrome. Use isolated data for checks that write progress.
