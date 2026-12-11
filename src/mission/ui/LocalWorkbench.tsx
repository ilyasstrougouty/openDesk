"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CircleDashed,
  Copy,
  ExternalLink,
  FolderGit2,
  GitBranch,
  Lightbulb,
  Lock,
  LockOpen,
  Play,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  UploadCloud,
  XCircle,
} from "lucide-react";
import {
  MissionWorkbenchSessionSchema,
  type StartWorkbenchInput,
} from "@/mission/types";
import {
  HOOK_BLOCK_MESSAGE,
  WorkspaceStateSchema,
  type WorkspaceCheck,
  type WorkspaceState,
} from "@/mission/types/workspace";
import { DiffViewer } from "./DiffViewer";

type Props = {
  initialInput: StartWorkbenchInput;
  onBack: () => void;
  backLabel: string;
  onPushed: () => void;
};

type GateDisplayStatus = "passed" | "failed" | "pending";

interface GateCardItem {
  id: string;
  label: string;
  status: GateDisplayStatus;
}

async function requestJson(url: string, data?: unknown): Promise<unknown> {
  const response = await fetch(
    url,
    data === undefined
      ? { cache: "no-store" }
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        },
  );
  const payload = (await response.json()) as { error?: string };
  if (!response.ok) {
    throw new Error(payload.error || "Workspace request failed.");
  }
  return payload;
}

function buildVsCodeHref(rawPath: string | undefined): string | undefined {
  if (!rawPath) return undefined;
  const normalized = rawPath.replaceAll("\\", "/");
  return (
    "vscode://file/" +
    normalized
      .replace(/^\//, "")
      .split("/")
      .map((part, index) =>
        index === 0 && /^[A-Za-z]:$/.test(part)
          ? part
          : encodeURIComponent(part),
      )
      .join("/")
  );
}

function deriveGateItems(workspace: WorkspaceState | null): GateCardItem[] {
  const checkStatusById = new Map<string, WorkspaceCheck["status"]>();
  for (const check of workspace?.checks ?? []) {
    checkStatusById.set(check.id, check.status);
  }

  const gateStatus = (
    checkId: string,
    passed: boolean | undefined,
  ): GateDisplayStatus => {
    if (passed) return "passed";
    const recorded = checkStatusById.get(checkId);
    if (recorded === "failed") return "failed";
    return "pending";
  };

  const reviewStatus: GateDisplayStatus = workspace?.gates.comprehensionPassed
    ? "passed"
    : workspace?.reviewFeedback
      ? "failed"
      : "pending";

  return [
    {
      id: "lockedTestUntouched",
      label: "Locked Red Test Untouched",
      status: gateStatus("locked-test", workspace?.gates.lockedTestUntouched),
    },
    {
      id: "diffHygienePassed",
      label: "Diff Scope Hygiene",
      status: gateStatus("diff-hygiene", workspace?.gates.diffHygienePassed),
    },
    {
      id: "linterPassed",
      label: "Formatter & Linter",
      status: gateStatus("lint", workspace?.gates.linterPassed),
    },
    {
      id: "existingTestsPassed",
      label: "Existing Test Suite",
      status: gateStatus("tests", workspace?.gates.existingTestsPassed),
    },
    {
      id: "acceptanceTestPassed",
      label: "Locked Acceptance Test",
      status: gateStatus("acceptance", workspace?.gates.acceptanceTestPassed),
    },
    {
      id: "comprehensionPassed",
      label: "2 Code-Review Questions",
      status: reviewStatus,
    },
  ];
}

export function LocalWorkbench({
  initialInput,
  onBack,
  backLabel,
  onPushed,
}: Props) {
  const [endpoint, setEndpoint] = useState("");
  const [workspace, setWorkspace] = useState<WorkspaceState | null>(null);
  const [pending, setPending] = useState("Loading workspace…");
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [answers, setAnswers] = useState<[number | null, number | null]>([
    null,
    null,
  ]);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      setPending("Loading workspace…");
      try {
        const workbenchPayload = (await requestJson(
          "/api/missions/workbench",
          initialInput,
        )) as { session: unknown };
        const session = MissionWorkbenchSessionSchema.parse(
          workbenchPayload.session,
        );
        const url = `/api/missions/workbench/${encodeURIComponent(session.id)}/workspace`;
        const wsPayload = (await requestJson(url)) as { workspace: unknown };
        const parsedWorkspace = WorkspaceStateSchema.parse(wsPayload.workspace);
        if (active) {
          setEndpoint(url);
          setWorkspace(parsedWorkspace);
          setError("");
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Could not load workspace.",
          );
        }
      } finally {
        if (active) {
          setPending("");
        }
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [initialInput, retry]);

  async function act(action: "prepare" | "verify" | "review" | "push") {
    if (pending || !endpoint) return;
    if (
      action === "review" &&
      (answers[0] === null || answers[1] === null)
    ) {
      setError("Select an answer for both code-review questions first.");
      return;
    }

    const statusLabels: Record<typeof action, string> = {
      prepare: "Preparing local workspace & pre-push guard…",
      verify: "Running 6-gate verification & isolated CI…",
      review: "Checking code-review answers…",
      push: "Pushing verified branch to GitHub…",
    };

    setPending(statusLabels[action]);
    setError("");

    try {
      const body =
        action === "review"
          ? { action, answers: [answers[0]!, answers[1]!] }
          : { action };
      const payload = (await requestJson(endpoint, body)) as {
        workspace: unknown;
      };
      const nextWorkspace = WorkspaceStateSchema.parse(payload.workspace);
      setWorkspace(nextWorkspace);
      if (action === "verify") {
        setAnswers([null, null]);
      }
      if (action === "push") {
        onPushed();
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Workspace gate action failed.",
      );
      try {
        const refreshed = (await requestJson(endpoint)) as {
          workspace: unknown;
        };
        setWorkspace(WorkspaceStateSchema.parse(refreshed.workspace));
      } catch {
        // Keep existing state visible if refresh fails.
      }
    } finally {
      setPending("");
    }
  }

  async function handleCopyPath() {
    if (!workspace?.path) return;
    try {
      await navigator.clipboard.writeText(workspace.path);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 2000);
    } catch {
      setError("Clipboard unavailable — select and copy the folder path shown.");
    }
  }

  const ideHref = buildVsCodeHref(workspace?.path);
  const gateItems = deriveGateItems(workspace);
  const gatesGreenCount = gateItems.filter(
    (item) => item.status === "passed",
  ).length;
  const isUnlocked = Boolean(workspace?.approved);
  const targetBranch =
    workspace?.branch ?? `opendesk/issue-${initialInput.issueNumber}`;
  const displayPath =
    workspace?.displayPath ??
    `~/opendesk-workspaces/${initialInput.repoFullName.split("/").pop() ?? "repo"}-issue-${initialInput.issueNumber}`;
  const lockedTestFile =
    workspace?.lockedTestFile ?? "Locked Red QA acceptance test";

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-7 sm:px-6">
      {/* Top navigation & live 6-Gate Padlock header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          className="ink-btn inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium"
          onClick={onBack}
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>{backLabel}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={initialInput.issueUrl}
            target="_blank"
            rel="noreferrer"
            className="ink-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium"
          >
            <span>Issue #{initialInput.issueNumber}</span>
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>

          <div
            className={
              isUnlocked
                ? "inline-flex items-center gap-2 rounded-full border border-[#BCE8CC] bg-[#E8F8EE] px-3.5 py-1.5 font-mono text-xs font-semibold text-[#15803D] tabular-nums"
                : "inline-flex items-center gap-2 rounded-full border border-[#F8C9D1] bg-[#FDECEF] px-3.5 py-1.5 font-mono text-xs font-semibold text-[#C8233C] tabular-nums"
            }
          >
            {isUnlocked ? (
              <LockOpen className="size-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Lock className="size-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{gatesGreenCount} / 6 Gates Green</span>
            <span className="text-[11px] uppercase">
              · {isUnlocked ? "Push Unlocked" : "Push Locked"}
            </span>
          </div>
        </div>
      </div>

      {/* Mission Title & Workspace Gate Flow Strip */}
      <header className="ink-window space-y-4 bg-[#FFFFFF] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-[#FCE9EC] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#B42137] tabular-nums">
                {initialInput.repoFullName} · #{initialInput.issueNumber}
              </span>
              <span className="inline-flex items-center rounded-full border border-[#EAE0DF] bg-[#FAF3F3] px-2.5 py-0.5 text-xs font-medium text-[#5E5963]">
                {initialInput.roleTitle}
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[#141316] sm:text-3xl">
              {initialInput.issueTitle}
            </h1>
          </div>
        </div>

        {/* Compact 4-stage Workspace Gate mental-model banner */}
        <div className="rounded-xl border border-[#EAE0DF] bg-[#FAF3F3] px-3.5 py-3">
          <p className="mb-2 font-mono text-[11px] font-semibold tracking-wider text-[#5E5963] uppercase">
            OpenDesk Owns the Workspace Gate
          </p>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#141316]">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#EAE0DF] bg-[#FFFFFF] px-2.5 py-1.5">
              <FolderGit2 className="size-3.5 text-[#D22D44]" aria-hidden="true" />
              Your IDE
            </span>
            <ArrowRight className="size-3.5 text-[#5E5963]" aria-hidden="true" />
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#F8C9D1] bg-[#FDECEF] px-2.5 py-1.5 text-[#C8233C]">
              <Lock className="size-3.5" aria-hidden="true" />
              Local Sandbox (.git/hooks/pre-push Lock)
            </span>
            <ArrowRight className="size-3.5 text-[#5E5963]" aria-hidden="true" />
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#EAE0DF] bg-[#FFFFFF] px-2.5 py-1.5">
              <ShieldCheck className="size-3.5 text-[#15803D]" aria-hidden="true" />
              OpenDesk 6-Gate CI &amp; Hints
            </span>
            <ArrowRight className="size-3.5 text-[#5E5963]" aria-hidden="true" />
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#BCE8CC] bg-[#E8F8EE] px-2.5 py-1.5 text-[#15803D]">
              <UploadCloud className="size-3.5" aria-hidden="true" />
              GitHub PR
            </span>
          </div>
        </div>
      </header>

      {/* STEP 1 — Open in Your IDE (1 Click) */}
      <section className="ink-card space-y-4 bg-[#FFFFFF] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex size-7 items-center justify-center rounded-full bg-[#FCE9EC] font-mono text-xs font-bold text-[#B42137] tabular-nums">
              1
            </span>
            <h2 className="text-lg font-bold text-[#141316]">
              Open in Your IDE
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#EAE0DF] bg-[#FAF3F3] px-2.5 py-1 font-mono text-xs font-medium text-[#141316]">
              <GitBranch className="size-3.5 text-[#D22D44]" aria-hidden="true" />
              {targetBranch}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#FDE68A] bg-[#FEF3C7] px-2.5 py-1 font-mono text-xs font-semibold text-[#B45309]">
              <Lock className="size-3" aria-hidden="true" />
              Locked QA Test: {lockedTestFile}
            </span>
          </div>
        </div>

        {workspace?.prepared && ideHref ? (
          <div className="space-y-3.5">
            <div className="rounded-xl border border-[#EAE0DF] bg-[#FAF3F3] p-3.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-[#B42137]">
                  {workspace.displayPath}
                </span>
                <span className="font-mono text-[11px] text-[#5E5963]">
                  VS Code · Cursor · IntelliJ · PyCharm · Neovim
                </span>
              </div>
              <p className="mt-1 break-all font-mono text-xs text-[#141316]">
                {workspace.path}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <a
                className="crimson-btn inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold"
                href={ideHref}
              >
                <span>Open in VS Code ↗</span>
              </a>

              <button
                type="button"
                className="ink-btn inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium"
                onClick={() => void handleCopyPath()}
              >
                {copied ? (
                  <>
                    <Check className="size-4 text-[#15803D]" aria-hidden="true" />
                    <span>Folder Path Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="size-4" aria-hidden="true" />
                    <span>Copy Folder Path</span>
                  </>
                )}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3.5">
            <p className="text-sm leading-relaxed text-[#5E5963]">
              Provision a clean local repository checkout at{" "}
              <code className="rounded bg-[#FAF3F3] px-1.5 py-0.5 font-mono text-xs text-[#141316]">
                {displayPath}
              </code>{" "}
              with branch{" "}
              <code className="rounded bg-[#FAF3F3] px-1.5 py-0.5 font-mono text-xs text-[#141316]">
                {targetBranch}
              </code>
              , the pre-installed Locked Red QA Test, and the{" "}
              <code className="rounded bg-[#FAF3F3] px-1.5 py-0.5 font-mono text-xs text-[#141316]">
                .git/hooks/pre-push
              </code>{" "}
              safety lock.
            </p>
            <button
              type="button"
              disabled={Boolean(pending)}
              className="crimson-btn inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
              onClick={() =>
                endpoint ? void act("prepare") : setRetry((count) => count + 1)
              }
            >
              <FolderGit2 className="size-4" aria-hidden="true" />
              <span>
                {endpoint ? "Prepare Local Workspace" : "Retry Loading Workspace"}
              </span>
            </button>
          </div>
        )}
      </section>

      {/* STEP 2 — Code in Your Own Stack */}
      <section className="ink-card space-y-3.5 bg-[#FFFFFF] p-5 sm:p-6">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex size-7 items-center justify-center rounded-full bg-[#FCE9EC] font-mono text-xs font-bold text-[#B42137] tabular-nums">
            2
          </span>
          <h2 className="text-lg font-bold text-[#141316]">
            Code in Your Own Stack
          </h2>
        </div>

        <p className="text-sm leading-relaxed text-[#5E5963]">
          Edit and save files normally in VS Code, IntelliJ, PyCharm, Cursor, or
          Neovim on{" "}
          <code className="rounded bg-[#FAF3F3] px-1.5 py-0.5 font-mono text-xs text-[#141316]">
            {targetBranch}
          </code>
          —no manual{" "}
          <code className="rounded bg-[#FAF3F3] px-1.5 py-0.5 font-mono text-xs text-[#141316]">
            git add
          </code>{" "}
          or{" "}
          <code className="rounded bg-[#FAF3F3] px-1.5 py-0.5 font-mono text-xs text-[#141316]">
            git commit
          </code>{" "}
          required. Keep{" "}
          <code className="rounded bg-[#FEF3C7] px-1.5 py-0.5 font-mono text-xs font-medium text-[#B45309]">
            {lockedTestFile}
          </code>{" "}
          untouched so your fix proves itself against the original acceptance
          test.
        </p>

        {/* Active .git/hooks/pre-push Terminal Guard Callout */}
        <div className="rounded-xl border border-[#F8C9D1] bg-[#FDECEF] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#C8233C]">
              <Terminal className="size-3.5 shrink-0" aria-hidden="true" />
              Active .git/hooks/pre-push Terminal Guard
            </span>
            <span className="font-mono text-[11px] font-medium text-[#B42137]">
              {isUnlocked && workspace?.approvedCommit
                ? `Unlocked only for verified commit ${workspace.approvedCommit.slice(0, 7)}`
                : "Blocks unverified git push from any terminal or IDE"}
            </span>
          </div>
          <pre className="mt-2 whitespace-pre-wrap break-words rounded-lg border border-[#F8C9D1] bg-[#FFFFFF] px-3 py-2 font-mono text-xs font-medium text-[#C8233C]">
            {workspace?.hookBlockMessage ?? HOOK_BLOCK_MESSAGE}
          </pre>
        </div>
      </section>

      {/* STEP 3 — Click "Verify My Changes" in OpenDesk */}
      <section className="ink-card space-y-5 bg-[#FFFFFF] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex size-7 items-center justify-center rounded-full bg-[#FCE9EC] font-mono text-xs font-bold text-[#B42137] tabular-nums">
              3
            </span>
            <h2 className="text-lg font-bold text-[#141316]">
              Click &ldquo;Verify My Changes&rdquo; in OpenDesk
            </h2>
          </div>

          <button
            type="button"
            className="crimson-btn inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
            disabled={!workspace?.prepared || Boolean(pending)}
            onClick={() => void act("verify")}
          >
            <Play className="size-4" aria-hidden="true" />
            <span>Verify My Changes</span>
          </button>
        </div>

        {/* Stable status bar (min-h-6 prevents layout shift during async runs) */}
        <div className="min-h-6">
          <p
            role="status"
            aria-live="polite"
            className="font-mono text-xs font-medium text-[#5E5963]"
          >
            {pending ||
              (workspace?.headCommit
                ? `Workspace HEAD: ${workspace.headCommit.slice(0, 7)} · ${workspace.changedFiles.length} changed file${workspace.changedFiles.length === 1 ? "" : "s"}`
                : workspace?.prepared
                  ? "Workspace ready — edit files in your IDE, then click Verify My Changes."
                  : "Prepare your local workspace in Step 1 to activate the 6-gate verifier.")}
          </p>
        </div>

        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-[#F8C9D1] bg-[#FDECEF] p-3.5 text-sm font-medium text-[#C8233C]"
          >
            <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p className="whitespace-pre-wrap break-words">{error}</p>
          </div>
        ) : null}

        {/* 6-Gate Verification Grid */}
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {gateItems.map((gate, index) => (
            <div
              key={gate.id}
              className={
                gate.status === "passed"
                  ? "flex items-center justify-between gap-2 rounded-xl border border-[#BCE8CC] bg-[#E8F8EE] px-3.5 py-2.5"
                  : gate.status === "failed"
                    ? "flex items-center justify-between gap-2 rounded-xl border border-[#F8C9D1] bg-[#FDECEF] px-3.5 py-2.5"
                    : "flex items-center justify-between gap-2 rounded-xl border border-[#EAE0DF] bg-[#FAF3F3] px-3.5 py-2.5"
              }
            >
              <div className="flex min-w-0 items-center gap-2">
                {gate.status === "passed" ? (
                  <CheckCircle2
                    className="size-4 shrink-0 text-[#15803D]"
                    aria-hidden="true"
                  />
                ) : gate.status === "failed" ? (
                  <XCircle
                    className="size-4 shrink-0 text-[#C8233C]"
                    aria-hidden="true"
                  />
                ) : (
                  <CircleDashed
                    className="size-4 shrink-0 text-[#5E5963]"
                    aria-hidden="true"
                  />
                )}
                <span className="truncate text-xs font-semibold text-[#141316]">
                  <span className="font-mono tabular-nums">{index + 1}.</span>{" "}
                  {gate.label}
                </span>
              </div>
              <span
                className={
                  gate.status === "passed"
                    ? "shrink-0 font-mono text-[11px] font-semibold text-[#15803D] uppercase"
                    : gate.status === "failed"
                      ? "shrink-0 font-mono text-[11px] font-semibold text-[#C8233C] uppercase"
                      : "shrink-0 font-mono text-[11px] font-medium text-[#5E5963] uppercase"
                }
              >
                {gate.status}
              </span>
            </div>
          ))}
        </div>

        {/* Senior Mentor Hints on Failure */}
        {workspace && workspace.mentorHints.length > 0 ? (
          <div className="space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#B45309]">
              <Lightbulb className="size-4 shrink-0" aria-hidden="true" />
              <span>Senior Mentor Hints</span>
            </h3>
            {workspace.mentorHints.map((hint) => (
              <div
                key={hint.id}
                className="space-y-2.5 rounded-xl border border-[#FDE68A] bg-[#FEF3C7] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-[#141316]">
                    {hint.title}
                  </h4>
                  <span className="rounded bg-[#FFFFFF] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#B45309]">
                    Gate: {hint.gate}
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-[#141316]">
                  {hint.hint}
                </p>
                {hint.excerpt ? (
                  <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-[#EAE0DF] bg-[#FFFFFF] p-3 font-mono text-xs text-[#141316]">
                    {hint.excerpt}
                  </pre>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}

        {/* Live Workspace git diff */}
        {workspace?.diff ? (
          <div className="space-y-2">
            {workspace.changedFiles.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-xs font-semibold text-[#5E5963]">
                  Changed files:
                </span>
                {workspace.changedFiles.map((file) => (
                  <code
                    key={file}
                    className="rounded-md border border-[#EAE0DF] bg-[#FAF3F3] px-2 py-0.5 font-mono text-xs text-[#141316]"
                  >
                    {file}
                  </code>
                ))}
              </div>
            ) : null}
            <DiffViewer
              fileName="Live Workspace git diff"
              patch={workspace.diff}
            />
          </div>
        ) : null}

        {/* CI Check Logs */}
        {workspace &&
        workspace.checks.some(
          (check) => check.status !== "pending" || check.output.length > 0,
        ) ? (
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-[#141316]">
              Verification &amp; CI Check Logs
            </h3>
            <div className="space-y-2">
              {workspace.checks.map((check) => (
                <details
                  key={check.id}
                  open={check.status === "failed"}
                  className="rounded-xl border border-[#EAE0DF] bg-[#FAF3F3] px-3.5 py-2.5"
                >
                  <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#141316]">
                    <span className="inline-flex items-center gap-2">
                      {check.status === "passed" ? (
                        <CheckCircle2
                          className="size-3.5 text-[#15803D]"
                          aria-hidden="true"
                        />
                      ) : check.status === "failed" ? (
                        <XCircle
                          className="size-3.5 text-[#C8233C]"
                          aria-hidden="true"
                        />
                      ) : (
                        <CircleDashed
                          className="size-3.5 text-[#5E5963]"
                          aria-hidden="true"
                        />
                      )}
                      <span>{check.label}</span>
                    </span>
                    <span
                      className={
                        check.status === "passed"
                          ? "font-mono text-[11px] text-[#15803D] uppercase"
                          : check.status === "failed"
                            ? "font-mono text-[11px] text-[#C8233C] uppercase"
                            : "font-mono text-[11px] text-[#5E5963] uppercase"
                      }
                    >
                      {check.status}
                    </span>
                  </summary>
                  {check.output ? (
                    <pre className="mt-2.5 max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-[#EAE0DF] bg-[#FFFFFF] p-3 font-mono text-xs text-[#141316]">
                      {check.output}
                    </pre>
                  ) : null}
                </details>
              ))}
            </div>
          </div>
        ) : null}

        {/* 2 Code-Review Questions (unlocked once all 5 code/CI gates pass) */}
        {workspace && workspace.questions.length === 2 ? (
          <div className="space-y-4 rounded-xl border border-[#EAE0DF] bg-[#FAF3F3] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[#141316]">
                  Final Gate: 2 Code-Review Questions
                </h3>
                <p className="text-xs text-[#5E5963]">
                  Confirm you understand your diff before unlocking{" "}
                  <code className="font-mono">.git/hooks/pre-push</code> for
                  GitHub.
                </p>
              </div>
              {workspace.approved ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#BCE8CC] bg-[#E8F8EE] px-3 py-1 font-mono text-xs font-semibold text-[#15803D]">
                  <CheckCircle2 className="size-3.5" aria-hidden="true" />
                  Comprehension Verified
                </span>
              ) : null}
            </div>

            {workspace.reviewFeedback ? (
              <div
                className={
                  workspace.approved
                    ? "rounded-lg border border-[#BCE8CC] bg-[#E8F8EE] px-3.5 py-2.5 text-xs font-semibold text-[#15803D]"
                    : "rounded-lg border border-[#FDE68A] bg-[#FEF3C7] px-3.5 py-2.5 text-xs font-semibold text-[#B45309]"
                }
              >
                {workspace.reviewFeedback}
              </div>
            ) : null}

            {!workspace.approved ? (
              <form
                className="space-y-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  void act("review");
                }}
              >
                {workspace.questions.map((question, qIndex) => (
                  <fieldset
                    key={question.id}
                    className="space-y-2 rounded-xl border border-[#EAE0DF] bg-[#FFFFFF] p-3.5"
                  >
                    <legend className="px-1 text-sm font-semibold text-[#141316]">
                      {qIndex + 1}. {question.question}
                    </legend>
                    <div className="space-y-1.5">
                      {question.options.map((option, oIndex) => {
                        const checked = answers[qIndex as 0 | 1] === oIndex;
                        return (
                          <label
                            key={option}
                            className={
                              checked
                                ? "flex cursor-pointer items-start gap-2.5 rounded-lg border border-[#D22D44] bg-[#FCE9EC] px-3 py-2 text-xs font-medium text-[#141316]"
                                : "flex cursor-pointer items-start gap-2.5 rounded-lg border border-[#EAE0DF] bg-[#FFFFFF] px-3 py-2 text-xs text-[#141316] transition-colors hover:bg-[#FAF3F3]"
                            }
                          >
                            <input
                              required
                              type="radio"
                              name={`review-question-${qIndex}`}
                              checked={checked}
                              onChange={() =>
                                setAnswers((prev) =>
                                  qIndex === 0
                                    ? [oIndex, prev[1]]
                                    : [prev[0], oIndex],
                                )
                              }
                              className="mt-0.5 accent-[#D22D44]"
                            />
                            <span>{option}</span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                ))}

                <button
                  type="submit"
                  disabled={
                    Boolean(pending) ||
                    answers[0] === null ||
                    answers[1] === null
                  }
                  className="ink-btn inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
                >
                  <ShieldCheck className="size-4" aria-hidden="true" />
                  <span>Submit Review Answers</span>
                </button>
              </form>
            ) : null}
          </div>
        ) : null}

        {/* Push to GitHub Mechanical Padlock Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EAE0DF] pt-4">
          <div className="space-y-0.5">
            <p className="text-sm font-bold text-[#141316]">
              {workspace?.pushed
                ? "Verified Branch Pushed to GitHub"
                : isUnlocked
                  ? "All 6 Gates Green — Ready to Push to GitHub"
                  : "GitHub Push Padlock Active"}
            </p>
            <p className="text-xs text-[#5E5963]">
              {workspace?.pushed
                ? `Branch ${targetBranch} is live and ready to open a Pull Request.`
                : isUnlocked
                  ? "Your verified revision matches .git/opendesk/approved-sha."
                  : "Pass all 5 CI/hygiene checks and 2 code-review questions to unlock."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={!isUnlocked || Boolean(workspace?.pushed) || Boolean(pending)}
              onClick={() => void act("push")}
              className="crimson-btn inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold disabled:opacity-55"
            >
              {workspace?.pushed ? (
                <>
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                  <span>Pushed to GitHub ✓</span>
                </>
              ) : isUnlocked ? (
                <>
                  <UploadCloud className="size-4" aria-hidden="true" />
                  <span>Push to GitHub</span>
                </>
              ) : (
                <>
                  <Lock className="size-4" aria-hidden="true" />
                  <span>Push to GitHub</span>
                </>
              )}
            </button>

            {workspace?.pushed && workspace.compareUrl ? (
              <a
                href={workspace.compareUrl}
                target="_blank"
                rel="noreferrer"
                className="ink-btn inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold"
              >
                <span>Open GitHub PR / Compare ↗</span>
              </a>
            ) : null}
          </div>
        </div>
      </section>
    </main>
  );
}
