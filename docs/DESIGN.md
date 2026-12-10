# Design

Core design system, visual language, and UX principles for `opendesk`.

## Visual Direction: Video-Game-Inspired Developer Studio
OpenDesk feels like a **tactile, stylized video game meets a real engineering workbench**—welcoming, atmospheric, and rewarding for students while staying crisp and functional during real coding tasks.

- **Diegetic 3D Start Screen ("Press Any Key"):** The app opens at a stylized 3D developer desk (monitor, mechanical keyboard, stacked books, pen cup, warm desk lamp) with subtle mouse parallax and a glowing monitor displaying `PRESS ANY KEY OR CLICK TO ENTER`.
- **Seamless Camera Zoom:** Pressing any key smoothly dollies the 3D camera directly into the monitor screen, transitioning straight into the full-screen OpenDesk OS dashboard.
- **Game-Like Progression Without Gimmicks:**
  - **Desks (`Role @ Repo`):** Styled like collectible contributor passes / role badges.
  - **Activity Heatmap:** GitHub-style contribution squares filterable by Role to visualize momentum.
  - **Mission HUD (`1. Red → 2. Green → 3. Verified`):** A crisp, game-HUD-style pipeline bar across the workbench showing live CI attempts like checkpoints.
  - **Mechanical PR Lock:** The "Open Draft PR" button is visibly locked until every verification gate clicks green and unlocks it.
  - **Verification Receipt:** A clean, shareable summary card earned upon clearing all checks.

## Design Principles
- **Clarity over clutter:** Keep the game-like atmosphere focused on entry, progression, and feedback—never let decoration obscure code diffs, tests, or error messages.
- **Progressive disclosure ("Zoom-In"):** 3D Desk → 30-second Project Orientation at the Desk level → focused 2–4 file Section Deep-Dive inside a Mission.
- **Transparent verification:** Make Red (failing repro test), Green (passing checks), and Verified (unlocked PR gate) visually unmistakable.
- **Accessible by default:** Keyboard navigation, readable contrast, `prefers-reduced-motion` support (instant transition option), and icon+label pairing alongside Red/Green colors.

## Key UI Surfaces
- **Screen 0 — 3D Desk Entry (Three.js):** Stylized 3D desk with books, pens, lamp, keyboard, and glowing monitor (`PRESS ANY KEY`).
- **Screen 1 — Home Dashboard:** Profile header, Role-filterable GitHub-style activity heatmap, "Continue Mission" card, "Your Desks" passes (or empty state), `+ Find a Role` button, and a subtle "Step Back to Desk" control.
- **Screen 2 — Repo Scanner:** Curated repo/role browser + GitHub URL input + live scan telemetry.
- **Screen 3 — Desk View:** Collapsible Project Orientation card + Role-filtered Issue Grid & Spotlight Mini-Map.
- **Screen 4 — Mission Workbench:** 3-step HUD pipeline (`Red → Green → Verified`), live CI pit-stop timeline, and gated "Open Draft PR" button.

## Tokens & Components
<!-- TODO: Link to token definitions and shared component library once tech stack is chosen -->
- Tokens: TBD
- Shared UI primitives: TBD
