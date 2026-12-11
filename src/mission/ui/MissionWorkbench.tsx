"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  Code2,
  Copy,
  ExternalLink,
  FileCode2,
  GitBranch,
  GitCommitHorizontal,
  GitPullRequest,
  Loader2,
  Lock,
  LockOpen,
  Play,
  RefreshCw,
  ShieldCheck,
  Terminal,
  XCircle,
} from "lucide-react";
import {
  MissionWorkbenchSessionSchema,
  type CiAttempt,
  type MissionWorkbenchSession,
  type PipelineStage,
  type StartWorkbenchInput,
  type VerificationCheck,
  type WorkbenchActionInput,
} from "@/mission/types";
import { DiffViewer } from "@/mission/ui/DiffViewer";
import { cn } from "@/lib/cn";

export interface MissionWorkbenchProps {
  initialInput: StartWorkbenchInput;
  backLabel: string;
  onBack: () => void;
  onPrExported?: (session: MissionWorkbenchSession) => void;
}

const STAGE_ORDER: readonly PipelineStage[] = ["red", "green", "verified"];

const STAGE_META: ReadonlyArray<{
  key: PipelineStage;
  shortLabel: string;
  hudLabel: string;
}> = [
  { key: "red", shortLabel: "1. Red", hudLabel: "1. Red: Reproduce" },
  { key: "green", shortLabel: "2. Green", hudLabel: "2. Green: Fix & CI" },
  {
    key: "verified",
    shortLabel: "3. Verified",
    hudLabel: "3. Verified: PR Lock",
  },
];

const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F"] as const;

function parseSessionPayload(raw: unknown): MissionWorkbenchSession | null {
  const direct = MissionWorkbenchSessionSchema.safeParse(raw);
  if (direct.success) return direct.data;
  if (raw && typeof raw === "object" && "session" in raw) {
    const wrapped = MissionWorkbenchSessionSchema.safeParse(
      (raw as { session: unknown }).session,
    );
    if (wrapped.success) return wrapped.data;
  }
  return null;
}

function extractErrorMessage(raw: unknown, fallback: string): string {
  if (
    raw &&
    typeof raw === "object" &&
    "error" in raw &&
    typeof (raw as { error: unknown }).error === "string"
  ) {
    return (raw as { error: string }).error;
  }
  return fallback;
}

function formatDurationMs(ms: number): string {
  if (ms >= 1000) {
    return `${(ms / 1000).toFixed(2)}s`;
  }
  return `${ms}ms`;
}

function extractFileNameFromPatch(patch: string, fallback: string): string {
  const match = /^\+\+\+\s+(?:b\/)?(.+)$/m.exec(patch);
  if (match && match[1] && match[1].trim() !== "/dev/null") {
    return match[1].trim();
  }
  return fallback;
}

function WorkbenchSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Initializing Red → Green → Verified Mission Workbench"
      className="space-y-6"
    >
      {/* Top context card skeleton */}
      <div className="bg-card rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="h-4 w-44 animate-pulse rounded bg-[#F4EAE9] motion-reduce:animate-none" />
            <div className="h-5 w-80 max-w-full animate-pulse rounded bg-[#F4EAE9] motion-reduce:animate-none" />
          </div>
          <div className="h-8 w-36 animate-pulse rounded-lg bg-[#F8F1F0] motion-reduce:animate-none" />
        </div>
        <div className="mt-4 space-y-2">
          <div className="h-3.5 w-full animate-pulse rounded bg-[#F8F1F0] motion-reduce:animate-none" />
          <div className="h-3.5 w-4/5 animate-pulse rounded bg-[#F8F1F0] motion-reduce:animate-none" />
        </div>
      </div>

      {/* Diff + Terminal split skeleton */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="glass-panel h-80 animate-pulse rounded-2xl p-5 motion-reduce:animate-none" />
        </div>
        <div className="lg:col-span-5">
          <div className="bg-card h-80 animate-pulse rounded-2xl p-5 motion-reduce:animate-none" />
        </div>
      </div>
    </div>
  );
}

function CheckStepRow({
  check,
  defaultExpanded,
}: {
  check: VerificationCheck;
  defaultExpanded: boolean;
}) {
  const [isOpen, setIsOpen] = useState(defaultExpanded);

  const statusIcon =
    check.status === "passed" ? (
      <CheckCircle2
        className="size-4 shrink-0 text-success"
        aria-hidden="true"
      />
    ) : check.status === "failed" ? (
      <XCircle
        className="size-4 shrink-0 text-destructive"
        aria-hidden="true"
      />
    ) : check.status === "running" ? (
      <Loader2
        className="size-4 shrink-0 animate-spin text-brand motion-reduce:animate-none"
        aria-hidden="true"
      />
    ) : (
      <Circle
        className="size-4 shrink-0 text-muted-foreground/60"
        aria-hidden="true"
      />
    );

  return (
    <div className="overflow-hidden rounded-xl bg-[#FBF6F5] ring-1 ring-inset ring-[#E8DEDD]">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex min-h-11 w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-[#F8F1F0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          {statusIcon}
          <div className="min-w-0">
            <div className="truncate text-xs font-medium text-foreground">
              {check.label}
            </div>
            <div className="truncate font-mono text-[11px] text-muted-foreground">
              $ {check.command}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <span
            className={cn(
              "rounded px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase",
              check.status === "passed" && "bg-success/12 text-success",
              check.status === "failed" && "bg-destructive/15 text-destructive",
              check.status === "running" && "bg-brand-muted text-brand",
              check.status === "pending" &&
                "bg-[#F8F1F0] text-muted-foreground",
            )}
          >
            {check.status}
          </span>
          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
            {formatDurationMs(check.durationMs)}
          </span>
          <ChevronDown
            className={cn(
              "size-3.5 text-muted-foreground transition-transform duration-150 ease-out motion-reduce:transition-none",
              isOpen && "rotate-180",
            )}
            aria-hidden="true"
          />
        </div>
      </button>

      {isOpen ? (
        <div className="border-t border-[#E8DEDD] p-3">
          <pre
            data-glass="opaque"
            className="whitespace-pre-wrap [overflow-wrap:anywhere] rounded-lg bg-background/95 p-3 font-mono text-[11px] leading-relaxed text-foreground/90 ring-1 ring-inset ring-[#E8DEDD]"
          >
            <code>{check.output || "No output captured."}</code>
          </pre>
        </div>
      ) : null}
    </div>
  );
}

export function MissionWorkbench({
  initialInput,
  backLabel,
  onBack,
  onPrExported,
}: MissionWorkbenchProps) {
  const [session, setSession] = useState<MissionWorkbenchSession | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [guidedPatchError, setGuidedPatchError] = useState<string | null>(null);
  const [draftPatch, setDraftPatch] = useState<string>("");
  const [pendingAction, setPendingAction] = useState<
    WorkbenchActionInput["action"] | null
  >(null);
  const [viewedStage, setViewedStage] = useState<PipelineStage>("red");
  const [selectedAttemptNum, setSelectedAttemptNum] = useState<number | null>(
    null,
  );
  const [receiptTab, setReceiptTab] = useState<"summary" | "markdown">(
    "summary",
  );
  const [copiedPrMarkdown, setCopiedPrMarkdown] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const previousStageRef = useRef<PipelineStage | null>(null);
  const exportedNotifiedRef = useRef(false);

  const initializeSession = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsInitializing(true);
    setInitError(null);
    setActionError(null);
    setGuidedPatchError(null);

    try {
      const response = await fetch("/api/missions/workbench", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(initialInput),
        signal: controller.signal,
      });

      const raw: unknown = await response.json();
      if (!response.ok) {
        throw new Error(
          extractErrorMessage(
            raw,
            `Failed to start mission workbench (${response.status}).`,
          ),
        );
      }

      const parsed = parseSessionPayload(raw);
      if (!parsed) {
        throw new Error(
          "Workbench response did not match MissionWorkbenchSession schema.",
        );
      }

      setSession(parsed);
      setDraftPatch(parsed.guidedPatchDraft);
      setViewedStage(parsed.stage);
      previousStageRef.current = parsed.stage;
      if (parsed.greenAttempts.length > 0) {
        setSelectedAttemptNum(
          parsed.greenAttempts[parsed.greenAttempts.length - 1].attemptNumber,
        );
      } else {
        setSelectedAttemptNum(null);
      }
      exportedNotifiedRef.current = parsed.prStatus === "exported";
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      setInitError(
        err instanceof Error
          ? err.message
          : "Unable to initialize mission workbench.",
      );
    } finally {
      if (abortRef.current === controller) {
        setIsInitializing(false);
      }
    }
  }, [initialInput]);

  useEffect(() => {
    void initializeSession();
    return () => {
      abortRef.current?.abort();
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, [initializeSession]);

  const dispatchAction = useCallback(
    async (payload: WorkbenchActionInput) => {
      if (!session || pendingAction !== null) return;

      setActionError(null);
      if (
        payload.action === "submit_guided_patch" ||
        payload.action === "set_green_mode"
      ) {
        setGuidedPatchError(null);
      }
      setPendingAction(payload.action);

      try {
        const encodedId = encodeURIComponent(session.id);
        const response = await fetch(
          `/api/missions/workbench/${encodedId}/action`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          },
        );

        const raw: unknown = await response.json();
        if (!response.ok) {
          throw new Error(
            extractErrorMessage(
              raw,
              `Workbench action failed (${response.status}).`,
            ),
          );
        }

        const updated = parseSessionPayload(raw);
        if (!updated) {
          throw new Error(
            "Updated session did not match MissionWorkbenchSession schema.",
          );
        }

        const prevAttemptCount = session.greenAttempts.length;
        setSession(updated);
        if (updated.guidedPatchDraft) {
          setDraftPatch((prev) =>
            prev.trim().length === 0 ? updated.guidedPatchDraft : prev,
          );
        }

        // Auto-select latest CI attempt when a new attempt is appended
        if (updated.greenAttempts.length > prevAttemptCount) {
          const latest =
            updated.greenAttempts[updated.greenAttempts.length - 1];
          setSelectedAttemptNum(latest.attemptNumber);
        }

        // Advance viewed stage automatically when pipeline stage progresses
        if (previousStageRef.current !== updated.stage) {
          previousStageRef.current = updated.stage;
          // If the user just ran the green loop or submitted a guided patch and it passed,
          // stay on Green briefly so they can inspect the green checks and click
          // "Proceed to Verified Gate ->", unless they confirmed repro (red -> green).
          if (payload.action === "confirm_repro") {
            setViewedStage("green");
          } else if (
            payload.action !== "run_green_loop" &&
            payload.action !== "submit_guided_patch"
          ) {
            setViewedStage(updated.stage);
          }
        }

        if (
          payload.action === "export_pr" &&
          updated.prStatus === "exported" &&
          !exportedNotifiedRef.current
        ) {
          exportedNotifiedRef.current = true;
          onPrExported?.(updated);
        }
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "Could not complete workbench action.";
        if (payload.action === "submit_guided_patch") {
          setGuidedPatchError(message);
        } else {
          setActionError(message);
        }
      } finally {
        setPendingAction(null);
      }
    },
    [session, pendingAction, onPrExported],
  );

  const handleCopyMarkdown = useCallback(async (markdown: string) => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopiedPrMarkdown(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedPrMarkdown(false);
        copyTimerRef.current = null;
      }, 1800);
    } catch {
      // Clipboard may be unavailable.
    }
  }, []);

  const latestAttempt = useMemo<CiAttempt | null>(() => {
    if (!session || session.greenAttempts.length === 0) return null;
    return session.greenAttempts[session.greenAttempts.length - 1] ?? null;
  }, [session]);

  const activeAttempt = useMemo<CiAttempt | null>(() => {
    if (!session || session.greenAttempts.length === 0) return null;
    if (selectedAttemptNum !== null) {
      const found = session.greenAttempts.find(
        (a) => a.attemptNumber === selectedAttemptNum,
      );
      if (found) return found;
    }
    return session.greenAttempts[session.greenAttempts.length - 1] ?? null;
  }, [session, selectedAttemptNum]);

  const highestUnlockedStageIndex = useMemo(() => {
    if (!session) return 0;
    const stageIdx = STAGE_ORDER.indexOf(session.stage);
    if (latestAttempt?.status === "passed") {
      return Math.max(stageIdx, 2);
    }
    if (session.reproConfirmed || session.greenAttempts.length > 0) {
      return Math.max(stageIdx, 1);
    }
    return stageIdx;
  }, [session, latestAttempt]);

  const gateItems = useMemo(() => {
    if (!session) return [];
    return [
      {
        key: "linterPassed",
        label: "Formatter & Linter",
        passed: session.gates.linterPassed,
      },
      {
        key: "existingTestsPassed",
        label: "Existing Test Suite",
        passed: session.gates.existingTestsPassed,
      },
      {
        key: "acceptanceTestPassed",
        label: "Locked Acceptance Test",
        passed: session.gates.acceptanceTestPassed,
      },
      {
        key: "diffHygienePassed",
        label: "Diff Scope Hygiene",
        passed: session.gates.diffHygienePassed,
      },
      {
        key: "lockedTestUntouched",
        label: "Locked Red Test Untouched",
        passed: session.gates.lockedTestUntouched,
      },
      {
        key: "comprehensionPassed",
        label: "Comprehension Check",
        passed: session.gates.comprehensionPassed,
      },
    ];
  }, [session]);

  const passedGateCount = useMemo(
    () => gateItems.filter((g) => g.passed).length,
    [gateItems],
  );

  const remainingGateLabels = useMemo(
    () => gateItems.filter((g) => !g.passed).map((g) => g.label),
    [gateItems],
  );

  const displayIssueNumber = session?.issueNumber ?? initialInput.issueNumber;
  const displayIssueTitle = session?.issueTitle ?? initialInput.issueTitle;
  const displayRoleTitle = session?.roleTitle ?? initialInput.roleTitle;
  const displayRepoFullName =
    session?.repoFullName ?? initialInput.repoFullName;
  const displayIssueUrl = session?.issueUrl ?? initialInput.issueUrl;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {/* Top Bar & 3-Step Segmented HUD */}
        <header className="mb-6 flex flex-col gap-4 border-b border-[#E8DEDD] pb-5 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex min-w-0 flex-wrap items-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={onBack}
              className="glass-control inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl bg-[#F8F1F0] px-3.5 py-2 text-xs font-medium text-foreground transition-[transform,background-color] duration-150 ease-out hover:bg-[#EFE3E2] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transition-none"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              <span>{backLabel}</span>
            </button>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={displayIssueUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-md font-mono text-xs font-semibold text-link transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand tabular-nums"
                >
                  <span>#{displayIssueNumber}</span>
                  <ExternalLink className="size-3" aria-hidden="true" />
                </a>
                <h1 className="truncate text-base font-semibold tracking-tight text-foreground sm:text-lg">
                  {displayIssueTitle}
                </h1>
              </div>
              <p className="truncate font-mono text-xs text-muted-foreground">
                {displayRoleTitle} @ {displayRepoFullName}
              </p>
            </div>
          </div>

          {/* 3-Step Segmented HUD */}
          <nav
            aria-label="Mission pipeline stages"
            className="mission-stage-nav max-w-full self-start xl:self-auto"
          >
            {STAGE_META.map((stageItem, idx) => {
              const isUnlocked = idx <= highestUnlockedStageIndex;
              const isViewing = viewedStage === stageItem.key;
              const isCompleted =
                (stageItem.key === "red" && Boolean(session?.reproConfirmed)) ||
                (stageItem.key === "green" &&
                  latestAttempt?.status === "passed") ||
                (stageItem.key === "verified" &&
                  session?.prStatus === "exported");

              return (
                <button
                  key={stageItem.key}
                  type="button"
                  disabled={!session || !isUnlocked}
                  aria-label={stageItem.hudLabel}
                  aria-current={isViewing ? "page" : undefined}
                  onClick={() => setViewedStage(stageItem.key)}
                  className={cn(
                    "segmented-item whitespace-nowrap",
                    (!session || !isUnlocked) &&
                      "cursor-not-allowed opacity-45 hover:bg-transparent hover:text-muted-foreground",
                  )}
                >
                  {isCompleted ? (
                    <CheckCircle2
                      className={cn(
                        "size-3.5 shrink-0",
                        isViewing ? "text-emerald-700" : "text-success",
                      )}
                      aria-hidden="true"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "size-2 shrink-0 rounded-full",
                        stageItem.key === "red" &&
                          (isViewing ? "bg-[#C8233C]" : "bg-destructive"),
                        stageItem.key === "green" &&
                          (isViewing
                            ? "bg-emerald-700"
                            : isUnlocked
                              ? "bg-success"
                              : "bg-muted-foreground/40"),
                        stageItem.key === "verified" &&
                          (isViewing
                            ? "bg-[#1D4ED8]"
                            : isUnlocked
                              ? "bg-status-done"
                              : "bg-muted-foreground/40"),
                      )}
                    />
                  )}
                  <span className="hidden md:inline">{stageItem.hudLabel}</span>
                  <span className="md:hidden">{stageItem.shortLabel}</span>
                </button>
              );
            })}
          </nav>
        </header>
        <p className="mb-5 rounded-xl border border-[#E8DEDD] bg-white px-4 py-3 text-sm text-foreground">
          <strong>Simulation workspace.</strong> Tests, patches, and check results are examples.
          To verify a contribution, apply the changes and run the commands in your repository.
        </p>

        {/* Body */}
        {isInitializing && !session ? (
          <WorkbenchSkeleton />
        ) : initError && !session ? (
          <div
            role="alert"
            className="bg-card mx-auto max-w-lg space-y-4 rounded-2xl p-8 text-center"
          >
            <div className="mx-auto flex size-11 items-center justify-center rounded-xl bg-destructive/15 text-destructive">
              <AlertTriangle className="size-5" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-base font-semibold text-foreground">
                Workbench failed to start
              </h2>
              <p className="text-sm text-muted-foreground">{initError}</p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={onBack}
                className="glass-control inline-flex min-h-10 items-center rounded-xl bg-[#F8F1F0] px-4 text-xs font-medium text-foreground transition-colors hover:bg-[#EFE3E2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                {backLabel}
              </button>
              <button
                type="button"
                onClick={() => void initializeSession()}
                className="glass-primary inline-flex min-h-10 items-center gap-2 rounded-xl px-4 text-xs font-medium text-primary-foreground transition-transform active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          </div>
        ) : session ? (
          <main className="space-y-6">
            {/* Inline action error banner */}
            {actionError ? (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-destructive/12 px-4 py-3 text-xs text-destructive ring-1 ring-inset ring-destructive/25"
              >
                <span>{actionError}</span>
                <button
                  type="button"
                  onClick={() => setActionError(null)}
                  className="rounded-md bg-destructive/20 px-2.5 py-1 font-medium text-destructive transition-colors hover:bg-destructive/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  Dismiss
                </button>
              </div>
            ) : null}

            {/* ============================================================ */}
            {/* STAGE 1 — RED (Reproduce via Red Tester)                     */}
            {/* ============================================================ */}
            {viewedStage === "red" ? (
              <section aria-label="Stage 1: Red Bug Reproduction" className="space-y-6">
                {/* Red Explanation Card */}
                <div className="bg-card rounded-2xl p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="max-w-3xl space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-destructive/15 px-2.5 py-0.5 font-mono text-[11px] font-medium text-destructive ring-1 ring-inset ring-destructive/30">
                          <span
                            className="size-1.5 rounded-full bg-destructive"
                            aria-hidden="true"
                          />
                          Stage 1 · Red Tester
                        </span>
                        <span className="font-mono text-xs text-muted-foreground">
                          Test-only sandbox thread
                        </span>
                      </div>
                      <h2 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
                        Reproduce the Bug with a Locked Acceptance Test
                      </h2>
                      <p className="text-sm leading-relaxed text-foreground/90">
                        {session.redExplanation}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2 rounded-xl bg-[#FEF3C7] px-3 py-2 font-mono text-[11px] text-[#B45309] ring-1 ring-inset ring-[#FDE68A]">
                      <Lock className="size-3.5 shrink-0" aria-hidden="true" />
                      <span>Test file locks before Green Loop</span>
                    </div>
                  </div>
                </div>

                {/* Locked Red Test Diff + Failing Terminal Output */}
                <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                  <div className="lg:col-span-7">
                    <DiffViewer
                      patch={session.redTestPatch}
                      fileName={session.lockedTestFile}
                      locked
                    />
                  </div>

                  <div className="space-y-4 lg:col-span-5">
                    <div
                      data-glass="opaque"
                      className="overflow-hidden rounded-xl bg-background/95 ring-1 ring-inset ring-[#E8DEDD] shadow-[inset_0_1px_0_var(--glass-rim),0_10px_28px_-14px_var(--glass-shade)]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8DEDD] bg-[#FBF6F5] px-3.5 py-2.5">
                        <div className="flex items-center gap-2 font-mono text-xs font-medium text-foreground">
                          <Terminal
                            className="size-3.5 text-muted-foreground"
                            aria-hidden="true"
                          />
                          <span>Red Test Output</span>
                        </div>
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-destructive/15 px-2 py-0.5 font-mono text-[11px] font-medium text-destructive ring-1 ring-inset ring-destructive/30">
                          <XCircle className="size-3" aria-hidden="true" />
                          FAIL — Bug Reproduced
                        </span>
                      </div>
                      <pre className="whitespace-pre-wrap [overflow-wrap:anywhere] p-4 font-mono text-xs leading-relaxed text-[#C8233C]">
                        <code>{session.redTestOutput}</code>
                      </pre>
                    </div>

                    {/* Human Checkpoint Action Card */}
                    <div className="glass-panel rounded-2xl p-5">
                      {session.reproConfirmed ? (
                        <div className="space-y-3">
                          <div className="flex items-center gap-2 text-xs font-medium text-success">
                            <CheckCircle2
                              className="size-4 shrink-0"
                              aria-hidden="true"
                            />
                            <span>
                              Reproduction Confirmed — Red test is locked for
                              the Green Loop.
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setViewedStage("green")}
                            className="moss-pill w-full justify-between text-sm font-medium"
                          >
                            <span>Inspect Green Fix &amp; CI Loop</span>
                            <span
                              className="moss-pill-well"
                              aria-hidden="true"
                            >
                              <ArrowRight className="size-4" />
                            </span>
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            Verify that this failing test accurately captures
                            issue{" "}
                            <span className="font-mono text-foreground tabular-nums">
                              #{session.issueNumber}
                            </span>
                            . Once confirmed, OpenDesk locks{" "}
                            <code className="font-mono text-foreground">
                              {session.lockedTestFile}
                            </code>{" "}
                            and launches the Green Solver.
                          </p>
                          <button
                            type="button"
                            disabled={pendingAction !== null}
                            onClick={() =>
                              void dispatchAction({ action: "confirm_repro" })
                            }
                            className="moss-pill w-full justify-between text-sm font-medium disabled:cursor-wait disabled:opacity-70"
                          >
                            <span>
                              {pendingAction === "confirm_repro"
                                ? "Locking Red Test & Starting Green Loop…"
                                : "Confirm Reproduction → Start Green Loop"}
                            </span>
                            <span
                              className="moss-pill-well"
                              aria-hidden="true"
                            >
                              {pendingAction === "confirm_repro" ? (
                                <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                              ) : (
                                <ArrowRight className="size-4" />
                              )}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            ) : null}

            {/* ============================================================ */}
            {/* STAGE 2 — GREEN (Fix & CI Pit-Stop Loop via Green Solver)    */}
            {/* ============================================================ */}
            {viewedStage === "green" ? (
              <section
                aria-label="Stage 2: Green Fix and CI Pit-Stop Loop"
                className="space-y-6"
              >
                {/* Top Status, Mode Switch & Locked Red Test Invariant Banner */}
                <div className="bg-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-md bg-success/15 px-2.5 py-0.5 font-mono text-[11px] font-medium text-success ring-1 ring-inset ring-success/30">
                        <span
                          className="size-1.5 rounded-full bg-success"
                          aria-hidden="true"
                        />
                        Stage 2 · Green Solver
                      </span>
                      <span className="font-mono text-xs text-muted-foreground tabular-nums">
                        {session.greenAttempts.length}{" "}
                        {session.greenAttempts.length === 1
                          ? "attempt"
                          : "attempts"}{" "}
                        recorded
                      </span>
                    </div>
                    <h2 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
                      {session.greenMode === "guided"
                        ? "Guided Patch Editor Against Locked Acceptance Test"
                        : "CI Pit-Stop Loop Against Locked Acceptance Test"}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {/* Compact Segmented Mode Switch */}
                    <div
                      role="group"
                      aria-label="Stage 2 Green learning mode"
                      className="segmented-dock"
                    >
                      <button
                        type="button"
                        aria-pressed={session.greenMode === "supervised"}
                        disabled={pendingAction !== null}
                        onClick={() => {
                          if (session.greenMode !== "supervised") {
                            void dispatchAction({
                              action: "set_green_mode",
                              mode: "supervised",
                            });
                          }
                        }}
                        className="segmented-item whitespace-nowrap text-xs disabled:opacity-60"
                      >
                        <Bot className="size-3.5 shrink-0" aria-hidden="true" />
                        <span>Supervised Codex</span>
                      </button>
                      <button
                        type="button"
                        aria-pressed={session.greenMode === "guided"}
                        disabled={pendingAction !== null}
                        onClick={() => {
                          if (session.greenMode !== "guided") {
                            void dispatchAction({
                              action: "set_green_mode",
                              mode: "guided",
                            });
                          }
                        }}
                        className="segmented-item whitespace-nowrap text-xs disabled:opacity-60"
                      >
                        <Code2
                          className="size-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Guided Editor</span>
                      </button>
                    </div>

                    {/* Prominent Mechanical Badge: Locked Red Test Untouched */}
                    <div
                      className={cn(
                        "inline-flex items-center gap-2 rounded-xl px-3.5 py-2 font-mono text-xs font-medium ring-1 ring-inset",
                        session.gates.lockedTestUntouched
                          ? "bg-[#E8F8EE] text-[#15803D] ring-[#BCE8CC]"
                          : "bg-destructive/15 text-destructive ring-destructive/30",
                      )}
                    >
                      <ShieldCheck
                        className="size-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        {session.gates.lockedTestUntouched
                          ? "Locked Red Test: Untouched ✓"
                          : "Warning: Locked Red Test Modified"}
                      </span>
                    </div>
                  </div>
                </div>

                {session.greenMode === "guided" ? (
                  <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                    {/* Left 7 Cols: Solid Glass Guided Patch Editor */}
                    <div className="bg-card space-y-4 rounded-2xl p-5 lg:col-span-7">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="space-y-0.5">
                          <h3 className="text-sm font-semibold tracking-tight text-foreground">
                            Guided Patch Editor
                          </h3>
                          <p className="text-xs text-muted-foreground">
                            Write or refine the implementation patch yourself
                            and verify it against the locked acceptance test.
                          </p>
                        </div>
                        <span className="rounded-md bg-[#F8F1F0] px-2 py-0.5 font-mono text-[11px] text-muted-foreground tabular-nums">
                          {draftPatch ? draftPatch.split("\n").length : 0} lines
                        </span>
                      </div>

                      {/* Inline Locked Red Test Invariant Notice */}
                      <div className="flex items-start gap-2.5 rounded-xl bg-[#FEF3C7] px-3.5 py-2.5 text-xs text-[#B45309] ring-1 ring-inset ring-[#FDE68A]">
                        <Lock
                          className="mt-0.5 size-3.5 shrink-0 text-[#B45309]"
                          aria-hidden="true"
                        />
                        <p className="leading-relaxed">
                          Locked Red Test (
                          <code className="font-mono text-[#B45309]">
                            {session.lockedTestFile}
                          </code>
                          ) is protected — edits to it will be rejected by the
                          harness.
                        </p>
                      </div>

                      {/* Opaque Monospace Code Frame */}
                      <div
                        data-glass="opaque"
                        className="overflow-hidden rounded-xl bg-background/95 ring-1 ring-inset ring-[#E8DEDD] shadow-[inset_0_1px_0_var(--glass-rim),0_10px_28px_-14px_var(--glass-shade)]"
                      >
                        <div className="flex items-center justify-between gap-2 border-b border-[#E8DEDD] bg-[#FBF6F5] px-3.5 py-2 font-mono text-[11px] text-muted-foreground">
                          <span className="inline-flex items-center gap-1.5 text-foreground/90">
                            <FileCode2
                              className="size-3.5 text-brand"
                              aria-hidden="true"
                            />
                            <span>Unified Patch Draft</span>
                          </span>
                          <span>monospace · spellcheck off</span>
                        </div>
                        <textarea
                          aria-label="Guided patch editor"
                          spellCheck={false}
                          rows={16}
                          value={draftPatch}
                          onChange={(event) => {
                            setDraftPatch(event.target.value);
                            if (guidedPatchError) setGuidedPatchError(null);
                          }}
                          placeholder="--- a/src/...\n+++ b/src/...\n@@ -1,3 +1,5 @@"
                          className="block min-h-[320px] w-full resize-y bg-transparent p-4 font-mono text-xs leading-relaxed text-foreground placeholder:text-muted-foreground/50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand"
                        />
                      </div>

                      {/* Inline 409 / Validation Error Alert */}
                      {guidedPatchError ? (
                        <div
                          role="alert"
                          className="flex items-start justify-between gap-3 rounded-xl bg-destructive/14 px-3.5 py-3 text-xs text-destructive ring-1 ring-inset ring-destructive/30"
                        >
                          <div className="flex items-start gap-2">
                            <AlertTriangle
                              className="mt-0.5 size-4 shrink-0"
                              aria-hidden="true"
                            />
                            <span className="leading-relaxed">
                              {guidedPatchError}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setGuidedPatchError(null)}
                            className="shrink-0 rounded-md bg-destructive/20 px-2 py-1 font-medium text-destructive transition-colors hover:bg-destructive/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                          >
                            Dismiss
                          </button>
                        </div>
                      ) : null}

                      {/* Submit Guided Patch CTA */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <span className="font-mono text-[11px] text-muted-foreground">
                          Validates diff hygiene, linter &amp; locked Red test
                        </span>
                        <button
                          type="button"
                          disabled={
                            pendingAction !== null ||
                            draftPatch.trim().length < 10
                          }
                          onClick={() =>
                            void dispatchAction({
                              action: "submit_guided_patch",
                              patch: draftPatch,
                            })
                          }
                          className="moss-pill text-sm font-medium disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          <span>
                            {pendingAction === "submit_guided_patch"
                              ? "Running Verification Checks…"
                              : "Run Verification Checks on My Patch"}
                          </span>
                          <span className="moss-pill-well" aria-hidden="true">
                            {pendingAction === "submit_guided_patch" ? (
                              <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                            ) : (
                              <Play className="size-3.5 fill-current" />
                            )}
                          </span>
                        </button>
                      </div>
                    </div>

                    {/* Right 5 Cols: Guided Verification Checks & Proceed Gate */}
                    <div className="space-y-4 lg:col-span-5">
                      {latestAttempt ? (
                        <>
                          <div className="bg-card space-y-3 rounded-2xl p-5">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="text-sm font-semibold tracking-tight text-foreground">
                                Verification Checks
                              </h3>
                              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                                {
                                  latestAttempt.checks.filter(
                                    (c) => c.status === "passed",
                                  ).length
                                }
                                /{latestAttempt.checks.length} passed
                              </span>
                            </div>

                            <p className="text-xs leading-relaxed text-muted-foreground">
                              {latestAttempt.summary}
                            </p>

                            {latestAttempt.status === "failed" &&
                            latestAttempt.stderrExcerpt ? (
                              <div
                                data-glass="opaque"
                                className="overflow-hidden rounded-xl bg-background/95 ring-1 ring-inset ring-destructive/35"
                              >
                                <div className="flex items-center justify-between gap-2 border-b border-destructive/20 bg-destructive/10 px-3 py-1.5">
                                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-destructive">
                                    <AlertTriangle
                                      className="size-3"
                                      aria-hidden="true"
                                    />
                                    {latestAttempt.failedCheckLabel ??
                                      "CI Check Failed"}
                                  </span>
                                </div>
                                <pre className="whitespace-pre-wrap [overflow-wrap:anywhere] p-3 font-mono text-[11px] leading-relaxed text-[#C8233C]">
                                  <code>{latestAttempt.stderrExcerpt}</code>
                                </pre>
                              </div>
                            ) : null}

                            <div className="space-y-2">
                              {latestAttempt.checks.map((check) => (
                                <CheckStepRow
                                  key={`guided-${latestAttempt.attemptNumber}-${check.id}`}
                                  check={check}
                                  defaultExpanded={check.status === "failed"}
                                />
                              ))}
                            </div>
                          </div>

                          {latestAttempt.status === "passed" ? (
                            <div className="glass-panel space-y-3 rounded-2xl p-5">
                              <div className="flex items-center gap-2 text-xs font-medium text-success">
                                <CheckCircle2
                                  className="size-4 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>
                                  Guided patch passed all simulated verification
                                  checks and the locked Red test.
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => setViewedStage("verified")}
                                className="moss-pill w-full justify-between text-sm font-medium"
                              >
                                <span>Proceed to Verified Gate →</span>
                                <span
                                  className="moss-pill-well"
                                  aria-hidden="true"
                                >
                                  <ArrowRight className="size-4" />
                                </span>
                              </button>
                            </div>
                          ) : null}
                        </>
                      ) : (
                        <div className="bg-card space-y-3 rounded-2xl p-5">
                          <h3 className="text-sm font-semibold tracking-tight text-foreground">
                            Harness Verification Gates
                          </h3>
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            Submit your patch to run the repository&apos;s
                            mechanical verification checks:
                          </p>
                          <ul className="space-y-2 font-mono text-xs text-foreground/85">
                            <li className="flex items-center gap-2 rounded-lg bg-[#FBF6F5] px-3 py-2 ring-1 ring-inset ring-[#E8DEDD]">
                              <ShieldCheck
                                className="size-3.5 shrink-0 text-[#15803D]"
                                aria-hidden="true"
                              />
                              <span>Locked Red Test Integrity</span>
                            </li>
                            <li className="flex items-center gap-2 rounded-lg bg-[#FBF6F5] px-3 py-2 ring-1 ring-inset ring-[#E8DEDD]">
                              <Terminal
                                className="size-3.5 shrink-0 text-muted-foreground"
                                aria-hidden="true"
                              />
                              <span>Formatter, Linter &amp; Typecheck</span>
                            </li>
                            <li className="flex items-center gap-2 rounded-lg bg-[#FBF6F5] px-3 py-2 ring-1 ring-inset ring-[#E8DEDD]">
                              <CheckCircle2
                                className="size-3.5 shrink-0 text-muted-foreground"
                                aria-hidden="true"
                              />
                              <span>Existing Suite + Acceptance Test</span>
                            </li>
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Horizontal CI Pit-Stop Timeline */}
                {session.greenAttempts.length > 0 ? (
                  <div
                    role="group"
                    aria-label="CI Pit-Stop Attempts"
                    className="flex flex-wrap items-center gap-2.5"
                  >
                    {session.greenAttempts.map((attempt, idx) => {
                      const isSelected =
                        activeAttempt?.attemptNumber === attempt.attemptNumber;
                      const passedCount = attempt.checks.filter(
                        (c) => c.status === "passed",
                      ).length;

                      return (
                        <div
                          key={attempt.attemptNumber}
                          className="flex items-center gap-2.5"
                        >
                          <button
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() =>
                              setSelectedAttemptNum(attempt.attemptNumber)
                            }
                            className={cn(
                              "flex min-h-11 items-center gap-2.5 rounded-xl px-4 py-2 text-left transition-[background-color,box-shadow,transform] duration-150 ease-out active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transition-none",
                              isSelected
                                ? attempt.status === "passed"
                                  ? "bg-card ring-1 ring-inset ring-success/60 shadow-[inset_0_1px_0_rgba(52,211,153,0.22)]"
                                  : "bg-card ring-1 ring-inset ring-destructive/60 shadow-[inset_0_1px_0_rgba(244,63,94,0.22)]"
                                : "glass-panel hover:bg-[#F8F1F0]",
                            )}
                          >
                            {attempt.status === "passed" ? (
                              <CheckCircle2
                                className="size-4 shrink-0 text-success"
                                aria-hidden="true"
                              />
                            ) : (
                              <XCircle
                                className="size-4 shrink-0 text-destructive"
                                aria-hidden="true"
                              />
                            )}
                            <div>
                              <div className="font-mono text-xs font-semibold text-foreground tabular-nums">
                                Attempt {attempt.attemptNumber}:{" "}
                                <span
                                  className={
                                    attempt.status === "passed"
                                      ? "text-success"
                                      : "text-destructive"
                                  }
                                >
                                  {attempt.status === "passed"
                                    ? "All Green ✓"
                                    : "Failed"}
                                </span>
                              </div>
                              <div className="font-mono text-[11px] text-muted-foreground tabular-nums">
                                {passedCount}/{attempt.checks.length} checks
                                passed
                              </div>
                            </div>
                          </button>

                          {idx < session.greenAttempts.length - 1 ? (
                            <ArrowRight
                              className="size-3.5 shrink-0 text-muted-foreground/60"
                              aria-hidden="true"
                            />
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="glass-panel rounded-2xl p-6 text-center text-sm text-muted-foreground">
                    No Green Solver attempts yet. Launch the first Codex fix
                    attempt below.
                  </div>
                )}

                {/* Active Attempt Evidence */}
                {activeAttempt ? (
                  <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                    {/* Left 7 Cols: Patch Diff + Summary */}
                    <div className="space-y-4 lg:col-span-7">
                      <div className="glass-panel rounded-2xl p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-foreground tabular-nums">
                            Attempt {activeAttempt.attemptNumber} Summary
                          </span>
                          <span className="font-mono text-[11px] text-muted-foreground">
                            Locked test:{" "}
                            <code className="text-foreground/85">
                              {session.lockedTestFile}
                            </code>
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm leading-relaxed text-foreground/90">
                          {activeAttempt.summary}
                        </p>
                      </div>

                      {activeAttempt.status === "failed" &&
                      activeAttempt.stderrExcerpt ? (
                        <div
                          data-glass="opaque"
                          className="overflow-hidden rounded-xl bg-background/95 ring-1 ring-inset ring-destructive/35"
                        >
                          <div className="flex items-center justify-between gap-2 border-b border-destructive/20 bg-destructive/10 px-3.5 py-2">
                            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-destructive">
                              <AlertTriangle
                                className="size-3.5"
                                aria-hidden="true"
                              />
                              Failed Check:{" "}
                              {activeAttempt.failedCheckLabel ?? "CI Check"}
                            </span>
                            <span className="font-mono text-[10px] tracking-wider text-destructive/85 uppercase">
                              stderr excerpt
                            </span>
                          </div>
                          <pre className="whitespace-pre-wrap [overflow-wrap:anywhere] p-3.5 font-mono text-xs leading-relaxed text-[#C8233C]">
                            <code>{activeAttempt.stderrExcerpt}</code>
                          </pre>
                        </div>
                      ) : null}

                      <DiffViewer
                        patch={activeAttempt.diffPatch}
                        fileName={extractFileNameFromPatch(
                          activeAttempt.diffPatch,
                          session.receipt.filesChanged[0] ??
                            "implementation.patch",
                        )}
                      />
                    </div>

                    {/* Right 5 Cols: Verification Checks StepList + Next CTA */}
                    <div className="space-y-4 lg:col-span-5">
                      <div className="bg-card space-y-3 rounded-2xl p-5">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold tracking-tight text-foreground">
                            Verification Checks
                          </h3>
                          <span className="font-mono text-xs text-muted-foreground tabular-nums">
                            {
                              activeAttempt.checks.filter(
                                (c) => c.status === "passed",
                              ).length
                            }
                            /{activeAttempt.checks.length} passed
                          </span>
                        </div>

                        <div className="space-y-2">
                          {activeAttempt.checks.map((check) => (
                            <CheckStepRow
                              key={`${activeAttempt.attemptNumber}-${check.id}`}
                              check={check}
                              defaultExpanded={check.status === "failed"}
                            />
                          ))}
                        </div>
                      </div>

                      {/* Stage 2 Action Footer */}
                      <div className="glass-panel rounded-2xl p-5">
                        {latestAttempt?.status === "passed" ? (
                          <div className="space-y-3">
                            <div className="flex items-center gap-2 text-xs font-medium text-success">
                              <CheckCircle2
                                className="size-4 shrink-0"
                                aria-hidden="true"
                              />
                              <span>
                                All simulated checks and the locked Red test passed
                                cleanly.
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setViewedStage("verified")}
                              className="moss-pill w-full justify-between text-sm font-medium"
                            >
                              <span>Proceed to Verified Gate →</span>
                              <span
                                className="moss-pill-well"
                                aria-hidden="true"
                              >
                                <ArrowRight className="size-4" />
                              </span>
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            <p className="text-xs leading-relaxed text-muted-foreground">
                              Feed the failing CI output back into the scoped
                              Green Solver thread so it can iterate while
                              keeping{" "}
                              <code className="font-mono text-foreground">
                                {session.lockedTestFile}
                              </code>{" "}
                              untouched.
                            </p>
                            <button
                              type="button"
                              disabled={pendingAction !== null}
                              onClick={() =>
                                void dispatchAction({
                                  action: "run_green_loop",
                                })
                              }
                              className="moss-pill w-full justify-between text-sm font-medium disabled:cursor-wait disabled:opacity-70"
                            >
                              <span>
                                {pendingAction === "run_green_loop"
                                  ? "Running Codex Green Fix Attempt…"
                                  : "Run Next Codex Fix Attempt"}
                              </span>
                              <span
                                className="moss-pill-well"
                                aria-hidden="true"
                              >
                                {pendingAction === "run_green_loop" ? (
                                  <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                                ) : (
                                  <Play className="size-3.5 fill-current" />
                                )}
                              </span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex justify-center">
                    <button
                      type="button"
                      disabled={pendingAction !== null}
                      onClick={() =>
                        void dispatchAction({ action: "run_green_loop" })
                      }
                      className="moss-pill text-sm font-medium disabled:cursor-wait disabled:opacity-70"
                    >
                      <span>
                        {pendingAction === "run_green_loop"
                          ? "Running Codex Green Fix Attempt…"
                          : "Run Next Codex Fix Attempt"}
                      </span>
                      <span className="moss-pill-well" aria-hidden="true">
                        {pendingAction === "run_green_loop" ? (
                          <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                        ) : (
                          <Play className="size-3.5 fill-current" />
                        )}
                      </span>
                    </button>
                  </div>
                )}
                  </>
                )}
              </section>
            ) : null}

            {/* ============================================================ */}
            {/* STAGE 3 — VERIFIED GATE (PR Lock + Comprehension + Receipt)  */}
            {/* ============================================================ */}
            {viewedStage === "verified" ? (
              <section
                aria-label="Stage 3: Verified Gate and PR Lock"
                className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12"
              >
                {/* Left 7 Cols: Mechanical Gate Checklist + Comprehension Check */}
                <div className="space-y-6 lg:col-span-7">
                  {/* Mechanical Gate Checklist Card */}
                  <div className="bg-card rounded-2xl p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8DEDD] pb-4">
                      <div>
                        <span className="font-mono text-[11px] font-medium tracking-wider text-status-done uppercase">
                          Stage 3 · Mechanical Verification Gate
                        </span>
                        <h2 className="mt-1 text-base font-semibold tracking-tight text-foreground">
                          6-Gate PR Readiness Checklist
                        </h2>
                      </div>
                      <span
                        className={cn(
                          "rounded-lg px-2.5 py-1 font-mono text-xs font-semibold tabular-nums ring-1 ring-inset",
                          passedGateCount === gateItems.length
                            ? "bg-success/15 text-success ring-success/30"
                            : "bg-status-interrupted/15 text-status-interrupted ring-status-interrupted/30",
                        )}
                      >
                        {passedGateCount}/{gateItems.length} Gates Passed
                      </span>
                    </div>

                    <ul className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {gateItems.map((gate) => (
                        <li
                          key={gate.key}
                          className={cn(
                            "flex items-center justify-between gap-3 rounded-xl px-3.5 py-3 ring-1 ring-inset",
                            gate.passed
                              ? "bg-[#E8F8EE] ring-[#BCE8CC]"
                              : "bg-[#FBF6F5] ring-[#E8DEDD]",
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            {gate.passed ? (
                              <CheckCircle2
                                className="size-4 shrink-0 text-success"
                                aria-hidden="true"
                              />
                            ) : (
                              <Lock
                                className="size-4 shrink-0 text-status-interrupted"
                                aria-hidden="true"
                              />
                            )}
                            <span className="truncate text-xs font-medium text-foreground">
                              {gate.label}
                            </span>
                          </div>
                          <span
                            className={cn(
                              "shrink-0 font-mono text-[10px] font-medium uppercase",
                              gate.passed
                                ? "text-success"
                                : "text-status-interrupted",
                            )}
                          >
                            {gate.passed ? "Passed" : "Locked"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Comprehension Check (AskCard style) */}
                  <div className="glass-panel rounded-2xl p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8DEDD] pb-4">
                      <div>
                        <span className="font-mono text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                          Human-in-the-Loop Comprehension Check
                        </span>
                        <h3 className="mt-1 text-base font-semibold tracking-tight text-foreground">
                          Verify You Understand the Fix Before Opening a PR
                        </h3>
                      </div>
                      {session.gates.comprehensionPassed ? (
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-success/15 px-2.5 py-1 font-mono text-xs font-medium text-success ring-1 ring-inset ring-success/30">
                          <CheckCircle2
                            className="size-3.5"
                            aria-hidden="true"
                          />
                          Completed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-status-interrupted/15 px-2.5 py-1 font-mono text-xs font-medium text-status-interrupted ring-1 ring-inset ring-status-interrupted/30">
                          <Lock className="size-3.5" aria-hidden="true" />
                          Required to Unlock PR
                        </span>
                      )}
                    </div>

                    <div className="mt-5 space-y-5">
                      {session.comprehensionQuestions.map((q, qIdx) => {
                        const selectedIdx = session.comprehensionAnswers[q.id];
                        const hasAnswered = selectedIdx !== undefined;
                        const isCorrect =
                          hasAnswered && selectedIdx === q.correctIndex;

                        return (
                          <div
                            key={q.id}
                            className="rounded-xl bg-[#FBF6F5] p-4 ring-1 ring-inset ring-[#E8DEDD]"
                          >
                            <div className="flex items-start gap-2.5">
                              <span className="mt-0.5 inline-flex shrink-0 items-center justify-center rounded-md bg-[#F4EAE9] px-2 py-0.5 font-mono text-[11px] font-semibold text-muted-foreground tabular-nums">
                                Q{qIdx + 1}
                              </span>
                              <p className="text-sm font-medium leading-snug text-foreground">
                                {q.question}
                              </p>
                            </div>

                            <div
                              role="radiogroup"
                              aria-label={q.question}
                              className="mt-3.5 space-y-2"
                            >
                              {q.options.map((option, optIdx) => {
                                const isChosen = selectedIdx === optIdx;
                                const isChosenCorrect =
                                  isChosen && optIdx === q.correctIndex;
                                const isChosenWrong =
                                  isChosen && optIdx !== q.correctIndex;

                                return (
                                  <button
                                    key={`${q.id}-${optIdx}`}
                                    type="button"
                                    role="radio"
                                    aria-checked={isChosen}
                                    disabled={pendingAction !== null}
                                    onClick={() =>
                                      void dispatchAction({
                                        action: "answer_comprehension",
                                        questionId: q.id,
                                        optionIndex: optIdx,
                                      })
                                    }
                                    className={cn(
                                      "flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs transition-[background-color,box-shadow,transform] duration-150 ease-out active:scale-[0.995] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-60 motion-reduce:transition-none",
                                      isChosenCorrect &&
                                        "bg-[#E8F8EE] text-[#15803D] ring-1 ring-inset ring-[#BCE8CC]",
                                      isChosenWrong &&
                                        "bg-[#FDECEF] text-[#C8233C] ring-1 ring-inset ring-[#C8233C]",
                                      !isChosen &&
                                        "bg-[#FBF6F5] text-foreground/90 ring-1 ring-inset ring-[#E8DEDD] hover:bg-[#F4EAE9]",
                                    )}
                                  >
                                    <div className="flex items-center gap-3">
                                      <span
                                        className={cn(
                                          "inline-flex size-6 shrink-0 items-center justify-center rounded-md font-mono text-[11px] font-semibold",
                                          isChosenCorrect &&
                                            "bg-[#E8F8EE] text-[#15803D]",
                                          isChosenWrong &&
                                            "bg-[#F8C9D1] text-[#C8233C]",
                                          !isChosen &&
                                            "bg-[#F4EAE9] text-muted-foreground",
                                        )}
                                      >
                                        {OPTION_LETTERS[optIdx] ?? optIdx + 1}
                                      </span>
                                      <span className="leading-relaxed">
                                        {option}
                                      </span>
                                    </div>

                                    {isChosenCorrect ? (
                                      <CheckCircle2
                                        className="size-4 shrink-0 text-success"
                                        aria-hidden="true"
                                      />
                                    ) : isChosenWrong ? (
                                      <XCircle
                                        className="size-4 shrink-0 text-destructive"
                                        aria-hidden="true"
                                      />
                                    ) : null}
                                  </button>
                                );
                              })}
                            </div>

                            {hasAnswered ? (
                              <div
                                className={cn(
                                  "mt-3 rounded-lg px-3.5 py-2.5 text-xs leading-relaxed ring-1 ring-inset",
                                  isCorrect
                                    ? "bg-[#E8F8EE] text-[#15803D] ring-[#BCE8CC]"
                                    : "bg-[#FDECEF] text-[#C8233C] ring-[#F8C9D1]",
                                )}
                              >
                                <span className="font-mono font-semibold uppercase">
                                  {isCorrect ? "Correct: " : "Not quite: "}
                                </span>
                                {q.explanation}
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Right 5 Cols: Mechanical PR Lock Card + Verification Receipt */}
                <aside className="space-y-6 lg:sticky lg:top-6 lg:col-span-5">
                  {/* Mechanical PR Lock Card */}
                  <div className="bg-card rounded-2xl p-6">
                    <div className="flex items-start gap-3.5">
                      <div
                        className={cn(
                          "flex size-11 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset transition-colors",
                          session.prStatus === "locked" &&
                            "bg-[#FEF3C7] text-[#B45309] ring-[#FDE68A]",
                          session.prStatus === "unlocked" &&
                            "bg-[#E8F8EE] text-[#15803D] ring-[#BCE8CC]",
                          session.prStatus === "exported" &&
                            "bg-success/15 text-success ring-success/35",
                        )}
                      >
                        {session.prStatus === "locked" ? (
                          <Lock className="size-5" aria-hidden="true" />
                        ) : session.prStatus === "unlocked" ? (
                          <LockOpen className="size-5" aria-hidden="true" />
                        ) : (
                          <GitPullRequest
                            className="size-5"
                            aria-hidden="true"
                          />
                        )}
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="font-mono text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                          Mechanical PR Lock
                        </div>
                        <h3 className="text-base font-semibold tracking-tight text-foreground">
                          {session.prStatus === "locked"
                            ? "PR Export Locked"
                            : session.prStatus === "unlocked"
                              ? "Ready to prepare comparison"
                              : "Comparison prepared"}
                        </h3>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {session.prStatus === "locked"
                            ? remainingGateLabels.length > 0
                              ? `Remaining to unlock: ${remainingGateLabels.join(", ")}.`
                              : "Pass all 6 verification gates to unlock PR creation."
                            : session.prStatus === "unlocked"
                              ? "All simulation gates passed."
                              : "Push your branch before opening the GitHub comparison."}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 border-t border-[#E8DEDD] pt-4">
                      {session.prStatus === "locked" ? (
                        <button
                          type="button"
                          disabled
                          className="flex min-h-11 w-full cursor-not-allowed items-center justify-center gap-2 rounded-full bg-[#F8F1F0] px-4 py-2.5 text-xs font-medium text-muted-foreground ring-1 ring-inset ring-[#E8DEDD] opacity-70"
                        >
                          <Lock className="size-3.5" aria-hidden="true" />
                          <span>Locked — Pass All Verification Gates</span>
                        </button>
                      ) : session.prStatus === "unlocked" ? (
                        <button
                          type="button"
                          disabled={pendingAction !== null}
                          onClick={() =>
                            void dispatchAction({ action: "export_pr" })
                          }
                          className="moss-pill w-full justify-between text-sm font-medium disabled:cursor-wait disabled:opacity-70"
                        >
                          <span>
                            {pendingAction === "export_pr"
                              ? "Preparing comparison…"
                              : "Prepare GitHub comparison"}
                          </span>
                          <span className="moss-pill-well" aria-hidden="true">
                            {pendingAction === "export_pr" ? (
                              <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                            ) : (
                              <GitPullRequest className="size-4" />
                            )}
                          </span>
                        </button>
                      ) : (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2 rounded-xl bg-[#E8F8EE] px-3.5 py-2.5 text-xs font-medium text-[#15803D] ring-1 ring-inset ring-[#BCE8CC]">
                            <span className="inline-flex items-center gap-2">
                              <CheckCircle2
                                className="size-4 shrink-0 text-success"
                                aria-hidden="true"
                              />
                              Comparison prepared
                            </span>
                            {session.receipt.exportedAt ? (
                              <span className="font-mono text-[10px] text-[#15803D] tabular-nums">
                                {new Date(
                                  session.receipt.exportedAt,
                                ).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </span>
                            ) : null}
                          </div>

                          {session.receipt.prUrl ? (
                            <a
                              href={session.receipt.prUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="moss-pill w-full justify-between text-sm font-medium"
                            >
                              <span className="truncate">
                                Open GitHub comparison
                              </span>
                              <span
                                className="moss-pill-well"
                                aria-hidden="true"
                              >
                                <ExternalLink className="size-4" />
                              </span>
                            </a>
                          ) : null}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Verification Receipt Card (data-glass="opaque" monospace) */}
                  <div
                    data-glass="opaque"
                    className="overflow-hidden rounded-2xl bg-background/95 ring-1 ring-inset ring-[#E8DEDD] shadow-[inset_0_1px_0_var(--glass-rim),0_12px_32px_-14px_var(--glass-shade)]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8DEDD] bg-[#FBF6F5] px-4 py-3">
                      <span className="font-mono text-xs font-semibold text-foreground">
                        Verification Receipt
                      </span>

                      <div className="flex items-center gap-1.5">
                        <div
                          role="group"
                          aria-label="Receipt view mode"
                          className="inline-flex rounded-lg bg-[#F8F1F0] p-0.5 ring-1 ring-inset ring-[#E8DEDD]"
                        >
                          <button
                            type="button"
                            aria-pressed={receiptTab === "summary"}
                            onClick={() => setReceiptTab("summary")}
                            className={cn(
                              "rounded-md px-2 py-1 font-mono text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                              receiptTab === "summary"
                                ? "bg-[#FCE9EC] text-[#B42137]"
                                : "text-muted-foreground hover:text-foreground",
                            )}
                          >
                            Summary
                          </button>
                          <button
                            type="button"
                            aria-pressed={receiptTab === "markdown"}
                            onClick={() => setReceiptTab("markdown")}
                            className={cn(
                              "rounded-md px-2 py-1 font-mono text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                              receiptTab === "markdown"
                                ? "bg-[#FCE9EC] text-[#B42137]"
                                : "text-muted-foreground hover:text-foreground",
                            )}
                          >
                            PR Markdown
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyMarkdown(
                              session.receipt.prBodyMarkdown,
                            )
                          }
                          aria-label="Copy PR Markdown"
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-[#F4EAE9] hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                        >
                          {copiedPrMarkdown ? (
                            <>
                              <Check
                                className="size-3 text-success"
                                aria-hidden="true"
                              />
                              <span className="text-success">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="size-3" aria-hidden="true" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {receiptTab === "summary" ? (
                      <div className="space-y-4 p-4 font-mono text-xs">
                        <div className="space-y-2">
                          <div className="flex items-start gap-2">
                            <GitBranch
                              className="mt-0.5 size-3.5 shrink-0 text-[#B42137]"
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <div className="text-[10px] text-muted-foreground uppercase">
                                Branch
                              </div>
                              <div className="break-all text-foreground">
                                {session.receipt.branchName}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-start gap-2">
                            <GitCommitHorizontal
                              className="mt-0.5 size-3.5 shrink-0 text-[#1D4ED8]"
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <div className="text-[10px] text-muted-foreground uppercase">
                                Commit
                              </div>
                              <div className="break-words text-foreground/90">
                                {session.receipt.commitMessage}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Files Changed */}
                        <div className="border-t border-[#E8DEDD] pt-3">
                          <div className="mb-1.5 flex items-center justify-between text-[10px] text-muted-foreground uppercase">
                            <span>Files Changed</span>
                            <span className="tabular-nums">
                              {session.receipt.filesChanged.length}
                            </span>
                          </div>
                          <ul className="space-y-1">
                            {session.receipt.filesChanged.map((filePath) => (
                              <li
                                key={filePath}
                                className="flex items-center gap-1.5 text-[11px] text-foreground/85"
                              >
                                <FileCode2
                                  className="size-3 shrink-0 text-muted-foreground"
                                  aria-hidden="true"
                                />
                                <span className="truncate" title={filePath}>
                                  {filePath}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        {/* Commands Passed */}
                        <div className="border-t border-[#E8DEDD] pt-3">
                          <div className="mb-1.5 flex items-center justify-between text-[10px] text-muted-foreground uppercase">
                            <span>Commands Passed</span>
                            <span className="tabular-nums">
                              {session.receipt.commandsPassed.length}
                            </span>
                          </div>
                          <ul className="space-y-1.5">
                            {session.receipt.commandsPassed.map((cmd) => (
                              <li
                                key={cmd}
                                className="flex items-start gap-1.5 text-[11px] text-[#15803D]"
                              >
                                <Check
                                  className="mt-0.5 size-3 shrink-0"
                                  aria-hidden="true"
                                />
                                <span className="break-all">$ {cmd}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    ) : (
                      <pre className="whitespace-pre-wrap [overflow-wrap:anywhere] p-4 font-mono text-[11px] leading-relaxed text-foreground/90 whitespace-pre-wrap break-words">
                        <code>{session.receipt.prBodyMarkdown}</code>
                      </pre>
                    )}
                  </div>
                </aside>
              </section>
            ) : null}
          </main>
        ) : null}
      </div>
    </div>
  );
}
