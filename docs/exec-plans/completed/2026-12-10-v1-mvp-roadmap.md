# Plan: OpenDesk v1 MVP Roadmap

- **Status:** Completed
- **Owner:** Team / Agents
- **Spec:** `docs/product-specs/core-user-journey.md`

## Goal
Deliver a working v1 of OpenDesk using Next.js, TypeScript, Tailwind CSS, Three.js (`@react-three/fiber`), and `@openai/codex-sdk`—guiding a user from the 3D Desk start screen through dynamic role discovery and a locally verified `Red → Green → Verified` OSS contribution pipeline.

## Steps
- [x] **Foundation & Harness:** Initialize Next.js + TypeScript + Tailwind + Vitest project and implement `scripts/verify.ts`, `scripts/arch-lint.ts`, and `scripts/doc-garden.ts`.
- [x] **Milestone 1 — Playable Shell (Screens 0–2):**
  - [x] Screen 0: Three.js 3D Desk scene (`PRESS ANY KEY` → smooth camera dolly into monitor → unmount `<Canvas>`).
  - [x] Screen 1: Home Dashboard (Profile, Role-filterable Activity Heatmap, Your Desks + Empty State, `+ Find a Role`, "Step Back to Desk").
  - [x] Screen 2: Curated Repo/Role Browser + Custom GitHub URL input UI.
- [x] **Milestone 2 — Dynamic Repo Recon & Desk View (Screens 2–3):**
  - [x] Sandbox path manager + GitHub snapshot client + Read-only Scout service scanning `CONTRIBUTING.md`, CI workflows, and open issues.
  - [x] Screen 3: 30-second Project Orientation + Role-filtered Issue Grid & Spotlight Mini-Map + Section Deep-Dive.
- [x] **Milestone 3 — `Red → Green → Verified` Workbench (Screen 4):**
  - [x] Stage 1 (Red): Section Deep-Dive + Red Tester locked failing acceptance test + reproduction confirmation.
  - [x] Stage 2 (Green): Green Solver CI pit-stop timeline against locked test + real linter/test output.
  - [x] Stage 3 (Verified): 6-gate Mechanical PR Lock, Comprehension Check (`AskCard`), Verification Receipt, and Draft PR export.
- [x] Verify end-to-end with `npm run verify`.

## Decision Log
- 2026-12-10: Locked tech stack to Next.js (App Router) + TypeScript + Tailwind CSS v4 + `shadcn/ui` + Solid Glass (`deeplethe/solid-glass`) + Three.js (`@react-three/fiber` / `@react-three/drei`) + `@openai/codex-sdk` + Octokit + local SQLite/JSON persistence.
- 2026-12-10: Installed 30 workspace design, glass, and motion skills under `.agents/skills/` (`impeccable`, `stageshow`, `solid-glass`, 20 `emilkowalski/skills` packages from aiforui.dev, and 7 `MengTo/Skills` packages) with **Interactivity & Clarity** as the UI North Star (`docs/DESIGN.md`).

## Verification Evidence
- Pending implementation.
