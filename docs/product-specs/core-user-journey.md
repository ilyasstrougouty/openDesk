# Spec: Core User Journey

- **Status:** Draft
- **Last Updated:** 2026-12-10

## Overview
Defines the 5-screen core flow for OpenDesk in one unified **Editorial Ink & Crimson Studio** daylight design—starting from a self-explanatory 2D Landing Hero with an inline GitHub repo scanner, through the Profile Dashboard, dynamic Role (Desk) enrollment, scoped Mission selection, and the Red → Green → Verified pipeline.

---

## Screen 0: 2D Editorial Landing Hero (Repo Input & Live Preview)
The instant-loading 2D entry screen explaining OpenDesk to first-time visitors in under 5 seconds.

- **Top Navigation:** `OPENDESK` crimson mark, outlined pill navigation (`How It Works`, `Verification Gate`, `Explore Repos`, `Docs`), and `Open Studio ↗` crimson CTA.
- **Hero Value Prop & Inline Scanner:**
  - Eyebrow pill: `Verified Open Source Contributions`
  - Headline: **`Ship Open Source PRs That Actually Merge.`**
  - Subhead: *"Paste any GitHub repo—OpenDesk maps the codebase, matches issues to your skills, and verifies your fix locally before you push."*
  - Live inline GitHub URL input (`github.com/vercel/next.js`) + `Scan Repo →` crimson CTA + clickable starter chips (`vercel/next.js`, `supabase/supabase`, `tailwindlabs/tailwindcss`) that enter the studio and scan immediately.
- **Interactive Studio Preview Window:** Ink-framed (`1.5px solid #19181B`) + blush-offset window previewing `Role: AI Engineer • openDesk`, `Issue #42 · Fix eval runner`, the 3-step `1. Bug Reproduced → 2. Fix & CI Passed → 3. PR Unlocked ✓` flow, crimson Activity Heatmap, and `Matched Issues`.

---

## Screen 1: Home Dashboard (Profile & Activity)
The user's landing page acts as an OSS contribution home base.

- **Activity Heatmap:** GitHub-style contribution squares displaying the user's verified OpenDesk activity over time.
- **Continue Active Mission:** If the user has an in-progress Mission, surface a 1-click resume card showing the repo, role, issue, and current pipeline stage.
- **Your Roles (Desks):**
  - **Enrolled state:** Displays each enrolled Desk as `Role @ Repo` (e.g., *AI Engineer @ OpenDesk*, *Data Scientist @ ChatGPT-OSS*) with completed PR counts and mission progress.
  - **Empty state:** If the user has no roles yet, display a welcoming empty state guiding them to enroll.
- **`+ Find a Role` CTA:** Always visible (both in empty and populated states) to discover or scan a new repo.
- **Mission History / Portfolio View:** Allows viewing completed missions and verified PRs across all Desks, filterable by Role.

---

## Screen 2: Find a Role & Repo Scanner
Triggered by `+ Find a Role`.

- **Curated Discovery:** Browse pre-indexed / featured open-source repositories and their available roles.
- **Custom Repo Input:** Paste or type any GitHub repository URL (e.g., `https://github.com/org/repo`).
- **Dynamic Role Scanning (`Scout` Agent — Read-Only):**
  - OpenDesk clones the repo into an isolated sandbox and runs the read-only **Scout** Codex role (see `docs/design-docs/agent-architecture.md`) to inspect `CONTRIBUTING.md`, `.github/workflows/*`, directory structure, and open issues.
  - OpenDesk returns the **actual roles relevant to that repo** (e.g., `AI Engineer`, `Data Scientist`, `Frontend`, `Backend`, `Docs & Tests`) rather than a rigid hardcoded list.
- Selecting a role creates/opens that **Desk (`Role @ Repo`)**.

---

## Screen 3: Your Desk (`Role @ Repo`)
The home workspace for a specific enrolled role on a repository.

1. **30-Second Project Orientation (Shown once / collapsible):**
   - Plain-English summary of what the repository does.
   - High-level folder map highlighting **this role's territory**.
   - Extracted "House Rules" from `CONTRIBUTING.md` and CI configs (linting, test commands, commit style).
2. **Role-Filtered Issue Grid & Mini-Map:**
   - Curated list of 3–5 open issues matched to the user's role, tagged with difficulty and estimated file blast radius.
   - Selecting an issue starts a **Mission** and unlocks the focused **Section Deep-Dive** (explaining only the 2–4 files relevant to that specific issue).

---

## Screen 4: Mission Workbench (The 3-Step Pipeline)
Guides the user from a scoped issue to a verified Draft PR.

### Stage 1 — Red (Reproduce via `Red Tester` Agent)
- Displays the **Section Deep-Dive** for the chosen issue.
- The test-scoped **Red Tester** Codex role writes a failing acceptance/reproduction test before any implementation code is touched.
- Mechanical gate: OpenDesk executes the test runner to verify the new test genuinely fails for the expected reason, and the user confirms the reproduction.

### Stage 2 — Green (Fix & Auto-Check Loop via `Green Solver` Agent)
- Implementation patch is developed while the acceptance test file from Stage 1 is **locked** against tampering.
- OpenDesk runs the repository's real linters, typecheckers, and test suites automatically.
- Failures feed back into the **Green Solver** loop transparently, displaying each retry like a live CI pit-stop timeline until all checks pass.

### Stage 3 — Verified Gate (PR Lock & `Reviewer / Coach` Export)
The **"Push & Open Draft PR"** button remains **locked** until every gate passes:
- [ ] Repo's real formatter & linter pass
- [ ] Existing test suite passes (no regressions)
- [ ] New acceptance test passes
- [ ] Diff hygiene check (changes stay within issue scope)
- [ ] *(Optional)* Quick comprehension check so the contributor can explain the change to maintainers

Once unlocked, OpenDesk fills out the repo's `.github/PULL_REQUEST_TEMPLATE.md` (if present), attaches a concise local Verification Receipt, and opens a Draft PR from the user's fork.

---

## Open Questions
- In Stage 2 (Green), should v1 launch with **Supervised Auto-Fix Mode**, **Guided Editor Mode**, or a toggle between both?
- Should v1 sandboxes run as local isolated workspaces (fastest MVP) or Docker containers from day one?
