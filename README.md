# OpenDesk

OpenDesk helps contributors find a role in a public GitHub repository and choose something to work on. A **desk** is a repository paired with a contributor role. A **mission** follows one issue from a failing acceptance test through a proposed fix and verification.

## Run locally

Use Node.js 22 with npm. From the repository root, run:

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000), or use the local URL printed by Next.js if that port is busy. The default workflow runs without a GitHub token or Codex CLI.

## Try a contribution

1. Select **Open Studio → Find a role**. Paste a public GitHub URL or `owner/repository`, scan it, and choose a role.
2. Open your desk. Select an issue to see its scope, suggested files, and test command. For an idea of your own, expand **Start a new feature** to draft a proposal or open the repository editor.
3. For an issue, select **Start Mission**. Review the failing acceptance test in **Red**, inspect the proposed fix and checks in **Green**, then review the result in **Verified**.

The default workbench uses example patches and check results. Before opening a real pull request, apply the change in a checkout of the target repository and run its tests there.

Return to **Desks** for saved repositories and roles, or **Missions** to resume work. OpenDesk stores local workspace data in `.opendesk-data/` on the machine running the server. Set `OPENDESK_DATA_DIR` to use another directory. If scans hit GitHub's anonymous API rate limit, set `GITHUB_PAT_TOKEN` in your local server environment and restart the dev server.

## Make a change

Routes and API handlers live in `src/app/`. For repository scanning and desk screens, start in `src/desk/`. For the mission workbench, start in `src/mission/`. The dashboard lives in `src/profile/`, GitHub requests in `src/github/`, and scout and pipeline logic in `src/harness/`.

Run `npm test` for the Vitest suite while iterating. Before handing off a change, run the full verification harness:

```sh
npm run verify
```

It runs TypeScript, ESLint, architecture checks, tests, and documentation checks. To test a production build locally, run `npm run build` followed by `npm start`.

For repository conventions, start with [AGENTS.md](AGENTS.md). Consult the [architecture map](ARCHITECTURE.md) when changing domain boundaries and the [frontend guide](docs/FRONTEND.md) when changing the UI.
