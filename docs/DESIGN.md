# Design

Core design system, visual language, material hierarchy, and workspace skill routing for `opendesk`.

## North Star: Interactivity & Clarity
Every visual and motion decision in OpenDesk serves two priorities—in this exact order:
1. **Clarity:** A first-time visitor must understand OpenDesk in 3 seconds, and contributors must read code diffs, terminal logs, orientation briefs, and verification gates effortlessly on high-contrast daylight surfaces.
2. **Interactivity:** Controls feel crisp, tactile, immediate, and 100% interruptible—from pasting a GitHub URL right in the hero to unlocking the PR Gate.

---

## Visual Direction: Editorial Ink & Crimson Studio (Daylight 2D)
OpenDesk uses one unified, unmistakable **indie-editorial developer aesthetic** across every screen (Screens 0–4):

- **Canvas & Surfaces:**
  - **Page Canvas (`--background`):** Warm porcelain paper (`#FDF9F8`), clean and airy with restrained pixel-square & dot-matrix margin motifs.
  - **Primary Cards (`--card`):** Crisp white (`#FFFFFF`) and soft warm blush-cream (`#FAF3F3`) containers with `1px solid #EAE0DF` inner borders or `1.5px solid #19181B` structural ink frames.
  - **Hero / Featured Window Frame (`.ink-window`):** `1.5px solid #19181B` outer ink border paired with a clean offset blush shadow plate (`8px 8px 0px #F8BDC7`).
- **Ink & Brand Palette:**
  - **Primary Ink (`--foreground`):** Deep charcoal-ink (`#141316`) for maximum text legibility.
  - **Secondary Ink (`--muted-foreground`):** Warm slate (`#5E5963`).
  - **Brand Crimson (`--brand`):** Studio crimson (`#D22D44`, hover `#B92238`) with soft blush tint pills (`#FCE9EC`, text `#B42137`).
  - **Semantic Verification Tokens:**
    - **Step 1 / Bug Reproduced (Red):** Soft blush (`#FDECEF`), crimson ink (`#C8233C`), border `#F8C9D1`.
    - **Step 2 & 3 / Verified & Passing (Green):** Soft mint (`#E8F8EE`), deep forest emerald (`#15803D`), border `#BCE8CC`.
    - **In Progress / Warning (Amber):** Soft amber (`#FEF3C7`), deep amber (`#B45309`), border `#FDE68A`.
- **Controls & Navigation:**
  - **Outlined Pill Navigation (`.pill-nav`):** White capsule framed in `1.5px solid #19181B` with clean hover/active blush pills.
  - **Primary Crimson CTA (`.crimson-btn`):** `#D22D44` fill, white semibold label, tactile `85ms` active press (`scale(0.98)`), visible focus ring.
  - **Outlined Ink Button (`.ink-btn`):** `#FFFFFF` fill, `1.5px solid #19181B`, dark ink text.

---

## Key UI Surfaces (Unified Across All 5 Screens)
- **Screen 0 — 2D Editorial Landing Hero (`LandingHero.tsx`):**
  - Top bar with crimson `OPENDESK` gear/node mark, outlined pill navigation (`How It Works`, `Verification Gate`, `Explore Repos`, `Docs`), and `Open Studio ↗` crimson CTA.
  - Left column: blush eyebrow pill (`Verified Open Source Contributions`), 2-line bold headline (**`Ship Open Source PRs / That Actually Merge.`**), concise 2-line subhead, live inline GitHub repo input (`github.com/vercel/next.js`) + `Scan Repo →` crimson button, and clickable starter chips (`vercel/next.js`, `supabase/supabase`, `tailwindlabs/tailwindcss`).
  - Right column: ink-framed OpenDesk Studio window preview (`stageshow` craft) with offset blush shadow showing `Role: AI Engineer • openDesk`, `Issue #42 · Fix eval runner`, the 3-step `1. Bug Reproduced → 2. Fix & CI Passed → 3. PR Unlocked ✓` flow, crimson Activity Heatmap, `This Issue` summary, and `Matched Issues`.
- **Screen 1 — Home Dashboard (`HomeDashboard.tsx`):** Profile header, blush-to-crimson Role-filterable Activity Heatmap, `Continue Mission` card, collectible `Your Desks` cards, and `Find a Role` crimson CTA.
- **Screen 2 — Repo Scanner Drawer (`RoleScannerDrawer.tsx`):** Ink-framed daylight drawer supporting custom GitHub URL scanning and curated OSS repo enrollment.
- **Screen 3 — Desk View (`DeskView.tsx` & `CodebaseMiniMap.tsx`):** Collapsible 30-second Project Orientation, Spotlight Codebase Mini-Map (blush territory + crimson/emerald issue spotlight), and sticky Section Deep-Dive.
- **Screen 4 — Mission Workbench (`MissionWorkbench.tsx` & `DiffViewer.tsx`):** 3-step pipeline bar (`1. Bug Reproduced → 2. Fix & CI → 3. PR Unlocked`), high-contrast daylight GitHub-style `DiffViewer`, Guided Patch Editor toggle, 6-gate checklist + Comprehension Check, Mechanical PR Padlock, and Verification Receipt.

---

## Workspace Design & Motion Skills Routing (`.agents/skills/`)
| Task / Surface | Activate Workspace Skill(s) in `.agents/skills/` |
| --- | --- |
| **Typography, hierarchy, layout rhythm & anti-slop discipline** | `impeccable`, `no-ai-design-slop` (passive), `audit-ai-design-slop`, `design-first-ui-prompting` |
| **Landing hero preview window & product storytelling** | `stageshow` |
| **Navigation docks, tactile buttons & press physics** | `segmented-field-menu`, `emil-design-eng`, `animate`, `choreograph` |
| **Responsiveness, 60fps performance, interruptibility & zero CLS** | `interrupt-ui`, `animation-performance`, `fix-layout-shift`, `remove-animations`, `break-ui` |

## Typography & Accessibility Invariants
- **Fonts:** Geist (`--font-sans`) for crisp geometric display/UI copy and Geist Mono (`--font-mono`) with `tabular-nums` on all issue numbers, PR counters, timers, and heatmap stats.
- **Accessibility:** High-contrast dark ink on warm daylight surfaces (`>= 7:1` body contrast), persistent `:focus-visible` outlines, icon + label pairing alongside Red/Green states, and full `prefers-reduced-motion` support.
