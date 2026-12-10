# Solid Glass UI Reference (`deeplethe/solid-glass`)

OpenDesk uses **Solid Glass** (`https://github.com/deeplethe/solid-glass`) as its primary 2D workspace surface material on top of `shadcn/ui` and Tailwind CSS, ensuring **high readability and clarity** across code diffs, CI logs, and agent status panels.

- **Workspace Skill:** `.agents/skills/solid-glass/SKILL.md` (includes vendored `references/solid-glass.css`).
- **Install Stylesheet:** `npx shadcn@latest add deeplethe/solid-glass/solid-glass`
- **Key Agent Primitives:** `panel`, `status-glyph`, `turn-status`, `tool-steps`, `diff-view`, `ask-card`, `task-notice`, `context-ring`.
- **Clarity Rule:** Keep reading, terminal, and diff surfaces near-opaque Solid Glass (`glass-panel`, `bg-card`, `bg-popover`, or `data-glass="opaque"`). Reserve refractive/shader glass effects (`refract-liquid-glass`, `shade-glass-button-press`, `moss-glass-controls`) strictly for interactive controls, tactile buttons, and hero/HUD accents—never behind dense code or long text.
