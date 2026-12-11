"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  FileCode2,
  FolderGit2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Terminal,
} from "lucide-react";
import type { Desk, RoleAccent } from "@/desk/types";
import {
  DeskReconResponseSchema,
  type DeskRecon,
  type ScopedIssueCard,
} from "@/harness/types";
import { CodebaseMiniMap } from "@/desk/ui/CodebaseMiniMap";
import { cn } from "@/lib/cn";

export interface DeskViewProps {
  desk: Desk;
  onBack: () => void;
  onStartMission: (issue: ScopedIssueCard) => void;
}

const ACCENT_DOT_CLASSES: Record<RoleAccent, string> = {
  teal: "bg-[#D22D44]",
  amber: "bg-[#D97706]",
  emerald: "bg-[#16A34A]",
  sky: "bg-[#2563EB]",
};

function DifficultyBadge({
  difficulty,
}: {
  difficulty: ScopedIssueCard["difficulty"];
}) {
  if (difficulty === "Easy") {
    return (
      <span className="inline-flex items-center rounded-md bg-success/15 px-2 py-0.5 font-mono text-[11px] font-medium text-success ring-1 ring-inset ring-success/25">
        Easy
      </span>
    );
  }
  if (difficulty === "Medium") {
    return (
      <span className="inline-flex items-center rounded-md bg-status-interrupted/15 px-2 py-0.5 font-mono text-[11px] font-medium text-status-interrupted ring-1 ring-inset ring-status-interrupted/25">
        Medium
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md bg-destructive/15 px-2 py-0.5 font-mono text-[11px] font-medium text-destructive ring-1 ring-inset ring-destructive/25">
      Hard
    </span>
  );
}

function ScoutSourceBadge({ source }: { source: DeskRecon["source"] }) {
  if (source === "live_github") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md bg-success/12 px-2.5 py-1 font-mono text-[11px] font-medium text-success ring-1 ring-inset ring-success/25">
        <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
        Live GitHub Recon
      </span>
    );
  }
  if (source === "codex_scout") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md bg-brand-muted px-2.5 py-1 font-mono text-[11px] font-medium text-brand ring-1 ring-inset ring-brand/25">
        <Sparkles className="size-3" aria-hidden="true" />
        Codex Scout Recon
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md bg-[#F8F1F0] px-2.5 py-1 font-mono text-[11px] font-medium text-muted-foreground ring-1 ring-inset ring-[#E8DEDD]">
      <BookOpen className="size-3" aria-hidden="true" />
      Curated Recon
    </span>
  );
}

function DeskViewSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading Desk reconnaissance"
      className="space-y-6"
    >
      {/* Orientation skeleton */}
      <div className="bg-card rounded-2xl p-6">
        <div className="flex items-center justify-between gap-4">
          <div className="h-5 w-64 animate-pulse rounded-md bg-[#F4EAE9] motion-reduce:animate-none" />
          <div className="h-7 w-24 animate-pulse rounded-md bg-[#F8F1F0] motion-reduce:animate-none" />
        </div>
        <div className="mt-4 space-y-2">
          <div className="h-4 w-full animate-pulse rounded bg-[#F8F1F0] motion-reduce:animate-none" />
          <div className="h-4 w-5/6 animate-pulse rounded bg-[#F8F1F0] motion-reduce:animate-none" />
        </div>
        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-xl bg-[#F8F1F0] ring-1 ring-inset ring-[#E8DEDD] motion-reduce:animate-none"
            />
          ))}
        </div>
      </div>

      {/* 12-col split skeleton */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="glass-panel h-40 animate-pulse rounded-2xl p-5 motion-reduce:animate-none"
            />
          ))}
        </div>
        <div className="lg:col-span-5">
          <div className="bg-card h-[28rem] animate-pulse rounded-2xl p-6 motion-reduce:animate-none" />
        </div>
      </div>
    </div>
  );
}

export function DeskView({ desk, onBack, onStartMission }: DeskViewProps) {
  const [recon, setRecon] = useState<DeskRecon | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRescanning, setIsRescanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOrientationOpen, setIsOrientationOpen] = useState(true);
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [hoveredIssueId, setHoveredIssueId] = useState<string | null>(null);
  const [copiedCommand, setCopiedCommand] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const fetchRecon = useCallback(
    async (mode: "initial" | "rescan") => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setError(null);
      if (mode === "initial") {
        setIsLoading(true);
      } else {
        setIsRescanning(true);
      }

      try {
        const response = await fetch(
          `/api/desks/${encodeURIComponent(desk.id)}/recon`,
          {
            cache: "no-store",
            signal: controller.signal,
          },
        );

        const raw: unknown = await response.json();
        if (!response.ok) {
          const message =
            raw &&
            typeof raw === "object" &&
            "error" in raw &&
            typeof (raw as { error: unknown }).error === "string"
              ? (raw as { error: string }).error
              : `Desk recon failed (${response.status}).`;
          throw new Error(message);
        }

        const parsed = DeskReconResponseSchema.safeParse(raw);
        if (!parsed.success) {
          throw new Error(
            "Recon response did not match the expected DeskRecon schema.",
          );
        }

        const { recon } = parsed.data;
        setRecon(recon);
        setSelectedIssueId((prev) => {
          if (prev && recon.issues.some((i) => i.id === prev)) {
            return prev;
          }
          return recon.issues[0]?.id ?? null;
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load Desk reconnaissance.",
        );
      } finally {
        if (abortRef.current === controller) {
          setIsLoading(false);
          setIsRescanning(false);
        }
      }
    },
    [desk.id],
  );

  useEffect(() => {
    void fetchRecon("initial");
    return () => {
      abortRef.current?.abort();
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, [fetchRecon]);

  const selectedIssue = useMemo<ScopedIssueCard | null>(() => {
    if (!recon || recon.issues.length === 0) return null;
    return (
      recon.issues.find((issue) => issue.id === selectedIssueId) ??
      recon.issues[0] ??
      null
    );
  }, [recon, selectedIssueId]);

  const activeIssueForSpotlight = useMemo<ScopedIssueCard | null>(() => {
    if (!recon) return null;
    if (hoveredIssueId) {
      const hovered = recon.issues.find((issue) => issue.id === hoveredIssueId);
      if (hovered) return hovered;
    }
    return selectedIssue;
  }, [recon, hoveredIssueId, selectedIssue]);

  const highlightedPaths = useMemo<readonly string[]>(() => {
    if (!activeIssueForSpotlight) return [];
    return activeIssueForSpotlight.highlightedDirPaths.length > 0
      ? activeIssueForSpotlight.highlightedDirPaths
      : activeIssueForSpotlight.blastRadiusFiles;
  }, [activeIssueForSpotlight]);

  const houseRules = useMemo(() => {
    if (recon && recon.houseRules.length > 0) return recon.houseRules;
    return desk.houseRules;
  }, [recon, desk.houseRules]);

  const handleCopyCommand = useCallback(async (command: string) => {
    try {
      await navigator.clipboard.writeText(command);
      setCopiedCommand(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedCommand(false);
        copyTimerRef.current = null;
      }, 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts; fail silently.
    }
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-7xl px-4 pt-6 pb-[clamp(4rem,12svh,8rem)] sm:px-6 lg:px-8">
        {/* Top Header */}
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[#E8DEDD] pb-5">
          <div className="flex min-w-0 flex-wrap items-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={onBack}
              className="glass-control inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#F8F1F0] px-3.5 py-2 text-xs font-medium text-foreground transition-[transform,background-color] duration-150 ease-out hover:bg-[#EFE3E2] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transition-none"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              <span>Back to Dashboard</span>
            </button>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    "size-2 shrink-0 rounded-full",
                    ACCENT_DOT_CLASSES[desk.accent],
                  )}
                  aria-hidden="true"
                />
                <h1 className="truncate text-lg font-semibold tracking-tight text-foreground sm:text-xl">
                  {desk.roleTitle}
                </h1>
                <span className="font-mono text-sm text-muted-foreground">
                  @
                </span>
                <a
                  href={desk.repoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-w-0 items-center gap-1.5 rounded-md font-mono text-sm font-medium text-link transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  <span className="truncate">{desk.repoFullName}</span>
                  <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {recon ? <ScoutSourceBadge source={recon.source} /> : null}

            <button
              type="button"
              disabled={isLoading || isRescanning}
              onClick={() => void fetchRecon(recon ? "rescan" : "initial")}
              className="glass-control inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#F8F1F0] px-3.5 py-2 text-xs font-medium text-foreground transition-[transform,background-color,opacity] duration-150 ease-out hover:bg-[#EFE3E2] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-50 motion-reduce:transition-none"
            >
              <RefreshCw
                className={cn(
                  "size-3.5",
                  isRescanning && "animate-spin motion-reduce:animate-none",
                )}
                aria-hidden="true"
              />
              <span>{isRescanning ? "Scanning…" : "Re-scan"}</span>
            </button>
          </div>
        </header>
        <details className="ink-card mb-6 p-4">
          <summary className="cursor-pointer font-semibold">Start a new feature</summary>
          <p className="mt-3 text-sm text-muted-foreground">Draft a proposal for the maintainers or open the repository in the browser editor to implement your idea.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <a className="crimson-btn" href={`${desk.repoUrl}/issues/new?body=${encodeURIComponent("## Feature proposal\n\n## Expected behavior\n\n## Acceptance criteria\n")}`} target="_blank" rel="noreferrer">Draft feature proposal on GitHub</a>
            <a className="ink-btn" href={`https://github.dev/${desk.repoFullName}`} target="_blank" rel="noreferrer">Open repository editor</a>
          </div>
        </details>

        {/* Main Body */}
        {isLoading && !recon ? (
          <DeskViewSkeleton />
        ) : error && !recon ? (
          <div
            role="alert"
            className="bg-card mx-auto max-w-lg space-y-4 rounded-2xl p-8 text-center"
          >
            <div className="mx-auto flex size-11 items-center justify-center rounded-xl bg-destructive/15 text-destructive">
              <AlertTriangle className="size-5" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-base font-semibold text-foreground">
                Reconnaissance unavailable
              </h2>
              <p className="text-sm text-muted-foreground">{error}</p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={onBack}
                className="glass-control inline-flex min-h-10 items-center rounded-xl bg-[#F8F1F0] px-4 text-xs font-medium text-foreground transition-colors hover:bg-[#EFE3E2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                Back to Dashboard
              </button>
              <button
                type="button"
                onClick={() => void fetchRecon("initial")}
                className="glass-primary inline-flex min-h-10 items-center gap-2 rounded-xl px-4 text-xs font-medium text-primary-foreground transition-transform active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          </div>
        ) : recon ? (
          <main className="space-y-6">
            {/* Inline rescan error banner if a re-scan fails while prior recon is shown */}
            {error ? (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-destructive/12 px-4 py-3 text-xs text-destructive ring-1 ring-inset ring-destructive/25"
              >
                <span>Re-scan failed: {error}</span>
                <button
                  type="button"
                  onClick={() => void fetchRecon("rescan")}
                  className="rounded-md bg-destructive/20 px-2.5 py-1 font-medium text-destructive transition-colors hover:bg-destructive/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  Retry
                </button>
              </div>
            ) : null}

            {/* Collapsible 30-Second Project Orientation */}
            <section
              aria-label="30-Second Project Orientation"
              className="bg-card rounded-2xl"
            >
              <button
                type="button"
                aria-expanded={isOrientationOpen}
                aria-controls="desk-orientation-panel"
                onClick={() => setIsOrientationOpen((prev) => !prev)}
                className="flex w-full items-center justify-between gap-4 rounded-2xl px-6 py-4 text-left transition-colors hover:bg-[#FBF6F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#F8F1F0] text-[#B42137]">
                    <FolderGit2 className="size-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold tracking-tight text-foreground">
                      30-Second Project Orientation
                    </h2>
                    <p className="truncate text-xs text-muted-foreground">
                      Architecture summary, Spotlight Codebase Mini-Map &amp;
                      repository House Rules
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2.5">
                  {activeIssueForSpotlight ? (
                    <span className="hidden rounded-md bg-[#FCE9EC] px-2 py-0.5 font-mono text-[11px] text-[#B42137] ring-1 ring-inset ring-[#F7C7CF] sm:inline-flex tabular-nums">
                      Spotlight: #{activeIssueForSpotlight.issueNumber}
                    </span>
                  ) : null}
                  <ChevronDown
                    className={cn(
                      "size-4 text-muted-foreground transition-transform duration-150 ease-out motion-reduce:transition-none",
                      isOrientationOpen && "rotate-180",
                    )}
                    aria-hidden="true"
                  />
                </div>
              </button>

              {isOrientationOpen ? (
                <div
                  id="desk-orientation-panel"
                  className="space-y-5 border-t border-[#E8DEDD] px-6 py-5"
                >
                  {/* Plain-English Orientation Summary */}
                  <p className="max-w-4xl text-sm leading-relaxed text-foreground/90">
                    {recon.orientationSummary}
                  </p>

                  {/* Embedded Spotlight Codebase Mini-Map */}
                  <CodebaseMiniMap
                    nodes={recon.codebaseMap}
                    highlightedPaths={highlightedPaths}
                  />

                  {/* House Rules Checklist */}
                  {houseRules.length > 0 ? (
                    <div className="rounded-xl bg-[#FBF6F5] p-4 ring-1 ring-inset ring-[#E8DEDD]">
                      <div className="mb-2.5 flex items-center gap-2">
                        <ShieldCheck
                          className="size-3.5 text-success"
                          aria-hidden="true"
                        />
                        <span className="font-mono text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                          House Rules (CONTRIBUTING.md &amp; CI)
                        </span>
                      </div>
                      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {houseRules.map((rule) => (
                          <li
                            key={rule}
                            className="flex items-start gap-2 text-xs leading-relaxed text-foreground/85"
                          >
                            <CheckCircle2
                              className="mt-0.5 size-3.5 shrink-0 text-success/85"
                              aria-hidden="true"
                            />
                            <span>{rule}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </section>

            {/* Role-Filtered Issue Grid + Section Deep-Dive (12-col split) */}
            <section
              aria-label="Repository issues and suggested scope"
              className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12"
            >
              {/* Left 7 Cols: Role-Filtered Issue List */}
              <div className="space-y-3 lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-semibold tracking-tight text-foreground">
                      Repository issues
                    </h2>
                    <span className="rounded-md bg-[#F4EAE9] px-2 py-0.5 font-mono text-xs text-muted-foreground tabular-nums">
                      {recon.issues.length}
                    </span>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    Role matches appear first
                  </span>
                </div>

                {recon.issues.length === 0 ? (
                  <div className="glass-panel rounded-2xl p-8 text-center">
                    <p className="text-sm font-medium text-foreground">
                      No repository issues available.
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Try clicking Re-scan to refresh live GitHub issues for{" "}
                      <span className="font-mono">{desk.repoFullName}</span>.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {recon.issues.map((issue) => {
                      const isSelected = selectedIssue?.id === issue.id;
                      const fileCount =
                        issue.blastRadiusFiles.length > 0
                          ? issue.blastRadiusFiles.length
                          : issue.deepDiveFiles.length;

                      return (
                        <button
                          key={issue.id}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => setSelectedIssueId(issue.id)}
                          onMouseEnter={() => setHoveredIssueId(issue.id)}
                          onMouseLeave={() =>
                            setHoveredIssueId((prev) =>
                              prev === issue.id ? null : prev,
                            )
                          }
                          onFocus={() => setHoveredIssueId(issue.id)}
                          onBlur={() =>
                            setHoveredIssueId((prev) =>
                              prev === issue.id ? null : prev,
                            )
                          }
                          className={cn(
                            "w-full rounded-2xl p-5 text-left transition-[background-color,box-shadow,transform] duration-150 ease-out active:scale-[0.995] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transition-none",
                            isSelected
                              ? "bg-card ring-1 ring-inset ring-[#D22D44] shadow-[inset_0_1px_0_rgba(45,212,191,0.22)]"
                              : "glass-panel hover:bg-[#F8F1F0]",
                          )}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-semibold text-muted-foreground tabular-nums">
                                #{issue.issueNumber}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {issue.roleMatch ? "Role match" : "General repository issue"}
                              </span>
                              <DifficultyBadge difficulty={issue.difficulty} />
                              {issue.labels.slice(0, 3).map((label) => (
                                <span
                                  key={label}
                                  className="rounded-md bg-[#F8F1F0] px-2 py-0.5 font-mono text-[11px] text-foreground/80"
                                >
                                  {label}
                                </span>
                              ))}
                            </div>

                            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground tabular-nums">
                              <FileCode2
                                className="size-3.5"
                                aria-hidden="true"
                              />
                              {fileCount} suggested {fileCount === 1 ? "path" : "paths"}
                            </span>
                          </div>

                          <h3 className="mt-2.5 text-sm font-semibold leading-snug text-foreground sm:text-base">
                            {issue.title}
                          </h3>

                          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                            {issue.plainEnglishSummary}
                          </p>

                          {issue.highlightedDirPaths.length > 0 ? (
                            <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[#E8DEDD] pt-3">
                              {issue.highlightedDirPaths
                                .slice(0, 4)
                                .map((dirPath) => (
                                  <span
                                    key={dirPath}
                                    className={cn(
                                      "rounded px-1.5 py-0.5 font-mono text-[10px]",
                                      isSelected
                                        ? "bg-[#FCE9EC] text-[#B42137]"
                                        : "bg-[#F8F1F0] text-muted-foreground",
                                    )}
                                  >
                                    {dirPath}
                                  </span>
                                ))}
                            </div>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Right 5 Cols: Sticky Solid Glass Section Deep-Dive */}
              <aside
                aria-label="Section Deep-Dive"
                className="min-w-0 lg:col-span-5"
              >
                {selectedIssue ? (
                  <div className="bg-card space-y-5 rounded-2xl p-6">
                    {/* Deep-dive header */}
                    <div className="space-y-2 border-b border-[#E8DEDD] pb-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-medium tracking-wider text-[#B42137] uppercase">
                          Inferred issue scope
                        </span>
                        <a
                          href={selectedIssue.issueUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-md font-mono text-xs text-link transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                        >
                          <span className="tabular-nums">
                            GitHub #{selectedIssue.issueNumber}
                          </span>
                          <ExternalLink
                            className="size-3"
                            aria-hidden="true"
                          />
                        </a>
                      </div>

                      <h3 className="text-base font-semibold leading-snug text-foreground">
                        <span className="font-mono text-muted-foreground tabular-nums">
                          #{selectedIssue.issueNumber}
                        </span>{" "}
                        {selectedIssue.title}
                      </h3>

                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {selectedIssue.deepDiveSummary}
                      </p>
                    </div>

                    {/* Target Files (2-4 files) */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                          Suggested paths
                        </span>
                        <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                          {selectedIssue.deepDiveFiles.length}{" "}
                          {selectedIssue.deepDiveFiles.length === 1
                            ? "path"
                            : "paths"}
                        </span>
                      </div>

                      <ul className="space-y-2">
                        {selectedIssue.deepDiveFiles.map((file) => (
                          <li
                            key={file.path}
                            className="rounded-xl bg-[#FBF6F5] p-3 ring-1 ring-inset ring-[#E8DEDD]"
                          >
                            <div className="flex items-center gap-1.5">
                              <FileCode2
                                className="size-3.5 shrink-0 text-[#B42137]"
                                aria-hidden="true"
                              />
                              <code
                                title={file.path}
                                className="truncate font-mono text-xs font-medium text-foreground"
                              >
                                {file.path}
                              </code>
                            </div>
                            <p className="mt-1.5 text-xs leading-relaxed text-foreground/85">
                              {file.roleInIssue}
                            </p>
                            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                              <span className="font-mono text-[#B42137]">
                                Hint:
                              </span>{" "}
                              {file.changeHint}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Suggested Test Command (opaque glass code block) */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                          <Terminal className="size-3" aria-hidden="true" />
                          Suggested Test Command
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyCommand(
                              selectedIssue.suggestedTestCommand,
                            )
                          }
                          aria-label="Copy test command"
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-[#F4EAE9] hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                        >
                          {copiedCommand ? (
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

                      <pre
                        data-glass="opaque"
                        className="overflow-x-auto rounded-xl bg-background/95 px-3.5 py-3 font-mono text-xs leading-relaxed text-foreground ring-1 ring-inset ring-[#E8DEDD]"
                      >
                        <code>{selectedIssue.suggestedTestCommand}</code>
                      </pre>
                    </div>

                    {/* Primary CTA: Tactile .moss-pill */}
                    <div className="border-t border-[#E8DEDD] pt-4">
                      <button
                        type="button"
                        onClick={() => onStartMission(selectedIssue)}
                        className="moss-pill w-full justify-between text-sm font-medium"
                      >
                        <span>Start Mission (Red → Green → Verified)</span>
                        <span className="moss-pill-well" aria-hidden="true">
                          <ArrowRight className="size-4" />
                        </span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="bg-card rounded-2xl p-6 text-center text-xs text-muted-foreground">
                    Select an issue on the left to inspect its target files and
                    suggested test command.
                  </div>
                )}
              </aside>
            </section>
          </main>
        ) : null}
      </div>
    </div>
  );
}
