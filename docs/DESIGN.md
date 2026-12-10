# Design

Core design system, visual language, and UX principles for `opendesk`.

## Design Principles
- **Clarity over clutter:** Every element should serve the active step of the contribution workflow.
- **Progressive disclosure ("Zoom-In"):** Show a 30-second Project Orientation at the Desk level, then reveal only the 2–4 relevant files inside a Mission's Section Deep-Dive.
- **Transparent verification:** Make CI feedback loops, failing tests (Red), passing checks (Green), and locked PR gates visually unmistakable.
- **Identity & momentum:** Highlight enrolled Roles (`Role @ Repo` Desks) and a GitHub-style activity heatmap on the home dashboard to reward steady learning.
- **Accessible by default:** Keyboard navigation, readable contrast, and clear status indicators (never rely on color alone for Red/Green states—pair with icons and labels).

## Key UI Surfaces
- **Home Dashboard:** Profile header, GitHub-style activity heatmap, "Continue Mission" card, "Your Desks" list (with empty state), and `+ Find a Role` button.
- **Repo Scanner:** Curated repo/role browser + GitHub URL input + live scan status.
- **Desk View:** Collapsible Project Orientation card + Role-filtered Issue Grid & Mini-Map.
- **Mission Workbench:** 3-step pipeline tracker (`1. Red → 2. Green → 3. Verified`), live terminal/check timeline, and gated "Open PR" button.

## Tokens & Components
<!-- TODO: Link to token definitions and shared component library once tech stack is chosen -->
- Tokens: TBD
- Shared UI primitives: TBD
