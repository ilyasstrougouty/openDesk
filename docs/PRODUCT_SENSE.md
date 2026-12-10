# Product Sense

Product intuition, target users, priorities, and explicit non-goals for `opendesk`.

## Core Problem & Vision
Junior developers and students are intimidated by large open-source codebases, local environment setup, and cryptic CI failures. Meanwhile, open-source maintainers are fatigued by broken, low-effort AI-generated PR spam from contributors who neither ran tests nor understand their own diffs.

**OpenDesk** is a verified, agentic contribution workbench for Open Source—a **"flight simulator" for OSS contribution**. Powered by headless Codex, it guides contributors from repo discovery to a locally verified, human-understood Pull Request.

## Target Users
1. **Junior Developers & Students:** Want to make real open-source contributions, learn proper CI/CD and TDD habits, and build a verified portfolio of roles and merged PRs.
2. **OSS Maintainers (Secondary Beneficiary):** Receive clean, scoped, pre-verified PRs that follow `CONTRIBUTING.md`, pass real linters/tests locally, and come from contributors who understand the change.

## Core Product Model: Desks & Missions
- **Desk (`Role @ Repo`):** Enrolling in a role on a repository creates a Desk (e.g., *AI Engineer @ OpenDesk*, *Data Scientist @ ChatGPT-OSS*). Roles are **dynamically discovered** by scanning the repository rather than hardcoded. A Desk holds the repo's cached orientation, rules, sandbox, and role-filtered issues.
- **Mission (Scoped Task):** A single issue worked inside a Desk through the 3-step verification pipeline (`Red → Green → Verified`) resulting in a Draft PR.
- **Zoom-In Onboarding (Progressive Disclosure):** First show a concise 30-second Project Orientation once per Desk (what the repo does, your role's territory, house rules). Then, after the user selects a task, zoom into a focused Section Deep-Dive covering only the 2–4 relevant files.

## Priorities
1. **Verification before submission:** The "Open PR" action stays locked until the repository's real linter, existing tests, and new acceptance test pass locally.
2. **Human understanding over blind automation:** Keep the contributor in the loop—confirming the failing reproduction test, seeing CI feedback loops transparently, and reviewing diffs before pushing.
3. **Interactivity & clarity without overwhelm:** Progressive disclosure (3D Desk → Project Overview → Role-Filtered Issues → Section Deep-Dive) paired with high-contrast Solid Glass reading/diff surfaces and crisp, interruptible tactile controls so large codebases never feel noisy or intimidating.
4. **Portfolio & momentum:** Surface enrolled Roles (Desks), active Missions, and a GitHub-style activity heatmap on the home dashboard.

## Non-Goals
- **No blind "1-click AI PR spam":** OpenDesk will never auto-open unverified PRs directly to upstream repos without passing the Verification Gate and user review.
- **Not a full general-purpose IDE:** Focus on the guided OSS contribution workflow rather than replacing VS Code or JetBrains.
- **No requirement to run the Codex desktop/web app:** Codex executes headlessly behind OpenDesk via the Codex CLI/SDK.
