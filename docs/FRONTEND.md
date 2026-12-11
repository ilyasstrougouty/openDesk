# Frontend Guidelines

Conventions for UI code under `src/<domain>/ui/`—governed by **Interactivity & Clarity** in our unified **Editorial Ink & Crimson Studio** daylight theme (see `docs/DESIGN.md`).

## Stack & Visual System
- **Framework & Styling:** Next.js (App Router) + React + TypeScript + Tailwind CSS v4.
- **Theme:** Unified daylight **Editorial Ink & Crimson Studio** (`#FDF9F8` porcelain canvas, `#FFFFFF` cards, `1.5px solid #19181B` structural ink borders, `#F8BDC7` offset blush plates, `#D22D44` crimson primary accent, `#15803D` mint-emerald verified states) with Geist & Geist Mono (`tabular-nums`).
- **No 3D / WebGL Overhead:** Screen 0 is a fast, 0ms-load 2D interactive editorial hero (`LandingHero.tsx`) with an inline GitHub repo scanner input and live product window preview.

## Interactivity & Clarity Rules
1. **Daylight Readability Everywhere:**
   - Never leave hardcoded dark-mode classes (`bg-black`, `text-white` on light surfaces, unreadable pale-on-white pastels) on cards, badges, code blocks, or diffs.
   - Code blocks and unified diffs (`DiffViewer`) use crisp daylight high-contrast styling (`#FFFFFF` / `#FAF6F5` surfaces, `#E8F8EE` + `#14532D` additions, `#FDECEF` + `#9F1239` deletions).
2. **Tactile, Interruptible Interactivity (`emil-design-eng` + `interrupt-ui`):**
   - Every transition (drawers, tabs, pipeline stage switches, landing-to-studio navigation) must be **interruptible mid-animation**—never block clicks or keyboard input.
   - Animate composite properties (`transform`, `opacity`) only; never use `transition-all`.
3. **Zero Layout Shift (`fix-layout-shift`):**
   - Reserve stable heights for async repo scans, heatmap inspection bars, and streaming CI checks so buttons never shift under the pointer.
4. **Anti-Slop & Worst-Case Stress Testing:**
   - Apply `no-ai-design-slop` and `impeccable` passively while authoring UI.
   - Stress-test long repo names, empty states, and multi-line diffs (`break-ui`).

## Layering & Boundaries
- Keep UI components focused on presentation and interaction; delegate business logic to `service/` and wiring to `runtime/`.
- Validate external inputs and API responses at boundaries (`zod` schemas in `types/`).

## Verification
- **Typecheck & Lint:** `npm run typecheck` and `npm run lint`
- **Architecture & Docs:** `npm run arch-lint` and `npm run doc-garden`
- **Unit / API Tests:** `npm test` (Vitest)
- **Full Harness Gate:** `npm run verify`
