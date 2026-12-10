# Design

Core design system, visual language, material hierarchy, and workspace skill routing for `opendesk`.

## North Star: Interactivity & Clarity
Every visual and motion decision in OpenDesk serves two priorities—in this exact order:
1. **Clarity:** Code diffs, terminal logs, orientation briefs, and verification gates must be effortlessly readable at a glance. Decoration must never compete with text or status signals.
2. **Interactivity:** Controls must feel tactile, immediate, and interruptible—giving crisp physical feedback when pressed, hovered, or unlocked without sluggish or unskippable animations.

---

## Visual Direction: Tactile Game-Inspired Studio + Solid Glass Workbench
OpenDesk pairs an atmospheric **3D developer desk entry** with a high-clarity **Solid Glass** engineering workspace:

- **Screen 0 — Diegetic 3D Desk ("Press Any Key"):** Stylized Three.js developer desk (monitor, mechanical keyboard, stacked books, pen cup, warm desk lamp) with subtle mouse parallax and a glowing monitor prompt (`PRESS ANY KEY OR CLICK TO ENTER`). Optional `refract-liquid-glass` lens accents are restricted strictly to Screen 0 / HUD overlays backed by the WebGL scene—**never** placed behind dense text or code.
- **Screens 1–4 — Solid Glass Workspace (`deeplethe/solid-glass`):** Thick, near-opaque smoky glass on an even dark neutral ground (`<html class="dark">` by default, with daylight support). Glass finish lives **strictly at the edges** (`--glass-rim`, `--glass-inner`, `--glass-edge`, `--glass-shade`), keeping card and panel faces neutral so code and typography stay razor-sharp.
- **Tactile Controls & Docks:**
  - **Navigation & Stage Docks (`segmented-field-menu`):** Compact inset docks with shared segment height, single `aria-current`, and high-contrast selected plates.
  - **Primary Actions & Desk Passes (`moss-glass-controls` & `shade-glass-button-press`):** Tactile glass pills and buttons with perimeter hover response, fingertip-local press physics (~85ms press, smooth release), and visible keyboard focus rings.
- **Semantic Motion & Hue (`solid-glass` + `aiforui.dev`):**
  - **Motion means something is running** (`StatusGlyph` morphing figures, `TurnStatus` timer, active CI pit-stop). Completed states stand still.
  - **Hue means outcome** (`--brand` sparingly, `--success` / `--status-done` for Verified Green, `--status-interrupted` for human checkpoints, `--destructive` for Red failing tests).

---

## Key UI Surfaces & Primitives
- **Screen 0 — 3D Desk Entry:** Three.js desk → ~700ms interruptible camera dolly into monitor → `<Canvas>` unmounts for 0% background GPU drain.
- **Screen 1 — Home Dashboard:** Profile header, Role-filterable GitHub-style activity heatmap, "Continue Mission" card, tactile Desk Passes (`Role @ Repo` or empty-desk CTA), `+ Find a Role`, and "Step Back to Desk".
- **Screen 2 — Repo Scanner:** Curated repo/role browser + GitHub URL input + live `StatusGlyph` / `TurnStatus` telemetry while the Scout agent runs.
- **Screen 3 — Desk View (`Role @ Repo`):** Collapsible 30-sec Project Orientation (`Panel`) + Role-filtered Issue Grid & Spotlight Mini-Map.
- **Screen 4 — Mission Workbench (`1. Red → 2. Green → 3. Verified`):**
  - Segmented HUD stage bar (`segmented-field-menu`).
  - High-clarity unified diff viewer (`DiffView` with `data-glass="opaque"` where needed) + expandable CI loop steps (`StepGroup` / `StepList` from `tool-steps`).
  - Human-in-the-loop Reproduction & Comprehension prompts (`AskCard`).
  - Mechanical **PR Lock** on the primary tactile button (`shade-glass-button-press`) that unlocks once all gates turn green, paired with a monospace **Verification Receipt**.

---

## Workspace Design & Motion Skills Routing (`.agents/skills/`)
Read the matching workspace skill(s) before designing, building, animating, or reviewing any UI surface:

| Task / Surface | Activate Workspace Skill(s) in `.agents/skills/` |
| --- | --- |
| **Core workspace panels, diffs, agent steps, typography & tokens** | `solid-glass` (`deeplethe/solid-glass`), `impeccable`, `design-first-ui-prompting` |
| **Tactile buttons, action pills, Desk passes & stage navigation** | `moss-glass-controls`, `shade-glass-button-press`, `segmented-field-menu` |
| **Screen 0 / WebGL-backed refractive glass accents ONLY** | `refract-liquid-glass` *(never use behind dense reading/code surfaces)* |
| **Component interaction craft, motion curves & choreography** | `emil-design-eng`, `animate`, `choreograph`, `gestures`, `apple-design` |
| **Responsiveness, 60fps performance, interruptibility & zero CLS** | `interrupt-ui`, `animation-performance`, `fix-layout-shift`, `remove-animations` |
| **Animated product walkthroughs, hero previews & cursor demos** | `stageshow` |
| **Quality gates, anti-slop audits & edge-case UI stress testing** | `no-ai-design-slop` (passive), `audit-ai-design-slop`, `review-animations`, `break-ui` |

## Typography & Accessibility Invariants
- **Fonts:** Geist (`--font-sans`, 14px body with generous leading) and Geist Mono (`--font-mono`), using `tabular-nums` on all counters, timers, check counts, and heatmap metrics so numbers never shift width.
- **Accessibility:** Keyboard-navigable controls (`>= 44px` hit targets where applicable), persistent `:focus-visible` outlines, icon + label pairing alongside Red/Green states, and automatic fallbacks for `prefers-reduced-motion` and `prefers-reduced-transparency`.
