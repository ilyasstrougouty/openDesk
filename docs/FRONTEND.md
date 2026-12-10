# Frontend Guidelines

Conventions for UI code under `src/<domain>/ui/`—governed by **Interactivity & Clarity** (see `docs/DESIGN.md` for the `.agents/skills/` routing table).

## Stack & Material Layer
- **Framework & Styling:** Next.js (App Router) + React + TypeScript + Tailwind CSS v4 + `shadcn/ui`.
- **Surface Theme:** **Solid Glass** (`deeplethe/solid-glass` — `.agents/skills/solid-glass/SKILL.md`), with Geist & Geist Mono typography (`tabular-nums` for dynamic figures).
- **3D Entry Scene (Screen 0):** Three.js via `@react-three/fiber` and `@react-three/drei`.

## Interactivity & Clarity Rules
1. **Clarity on Reading & Code Surfaces:**
   - Use Solid Glass panes (`glass-panel`, `bg-card`, `bg-popover`) and agent primitives (`DiffView`, `StepGroup`, `TurnStatus`, `StatusGlyph`, `AskCard`) for workspace screens.
   - Mark dense code/diff/terminal containers `data-glass="opaque"` when needed to guarantee contrast; never place refractive liquid-glass shaders behind code or long prose.
2. **Tactile, Interruptible Interactivity (`emil-design-eng` + `interrupt-ui`):**
   - Every transition and interaction (including the Screen 0 monitor zoom, dialogs, menus, and tab/stage switches) must be **interruptible mid-animation**—never block clicks or keyboard input while an animation settles.
   - Keep animations inside the 60fps frame budget (`animation-performance`): animate composite properties (`transform`, `opacity`) and reserve continuous shader/canvas work for active pointer/transition states.
   - Avoid unnecessary motion on high-frequency keyboard actions (`remove-animations`).
3. **Zero Layout Shift (`fix-layout-shift`):**
   - Reserve stable dimensions for async repo scans, heatmap grids, and streaming CI logs so buttons never jump under the user's pointer.
4. **3D `<Canvas>` Lifecycle:**
   - Unmount or pause the Screen 0 Three.js `<Canvas>` immediately after the ~700ms camera dolly into the monitor completes so active coding uses zero background GPU. Re-mount only on "Step Back to Desk".
   - Honor `prefers-reduced-motion` (instant crossfade, static rim highlights) and `prefers-reduced-transparency` (opaque panes).
5. **Anti-Slop & Worst-Case Stress Testing:**
   - Apply `no-ai-design-slop` and `impeccable` passively while authoring UI.
   - Before marking UI milestones complete, stress-test screens with worst-case data (`break-ui`: long repo names, 0 roles, 50+ CI lines, missing fields) and audit motion (`review-animations`).

## Layering & Boundaries
- Keep UI components focused on presentation and interaction; delegate business logic to `service/` and wiring to `runtime/`.
- Validate external inputs and API responses at boundaries (`zod` schemas in `types/`) before passing data into UI state.

## Verification
- **Typecheck & Lint:** `npm run typecheck` and `npm run lint`
- **Unit / Component Tests:** `npm test` (Vitest)
- **Full Harness Gate:** `npm run verify`
