"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Compass,
  ExternalLink,
  FolderGit2,
  GitBranch,
  Plus,
  Search,
  Shield,
  Star,
  X,
} from "lucide-react";
import {
  CuratedRepoSchema,
  type CuratedRepo,
  type Desk,
  type DiscoveredRole,
  type EnrollDeskInput,
  type RoleAccent,
} from "@/desk/types";
import { cn } from "@/lib/cn";

export interface RoleScannerDrawerProps {
  isOpen: boolean;
  initialRepoInput?: string;
  curatedRepos: CuratedRepo[];
  enrolledDesks: Desk[];
  onClose: () => void;
  onEnrollRole: (input: EnrollDeskInput) => Promise<void>;
}

const ACCENT_RING_CLASSES: Record<RoleAccent, string> = {
  teal: "bg-[#D22D44]",
  amber: "bg-[#D97706]",
  emerald: "bg-[#16A34A]",
  sky: "bg-[#2563EB]",
};

function StatusGlyphPulse() {
  return (
    <span
      className="inline-flex items-center gap-1"
      aria-hidden="true"
    >
      <span className="size-1.5 animate-pulse rounded-full bg-brand [animation-delay:0ms] motion-reduce:animate-none" />
      <span className="size-1.5 animate-pulse rounded-full bg-brand [animation-delay:160ms] motion-reduce:animate-none" />
      <span className="size-1.5 animate-pulse rounded-full bg-brand [animation-delay:320ms] motion-reduce:animate-none" />
    </span>
  );
}

function parseScannedRepo(payload: unknown): CuratedRepo | null {
  const direct = CuratedRepoSchema.safeParse(payload);
  if (direct.success) return direct.data;
  if (payload && typeof payload === "object" && "repo" in payload) {
    const nested = CuratedRepoSchema.safeParse(
      (payload as { repo: unknown }).repo,
    );
    if (nested.success) return nested.data;
  }
  return null;
}

export function RoleScannerDrawer({
  isOpen,
  initialRepoInput = "",
  curatedRepos,
  enrolledDesks,
  onClose,
  onEnrollRole,
}: RoleScannerDrawerProps) {
  const [repoInput, setRepoInput] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [scanElapsedMs, setScanElapsedMs] = useState(0);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scannedRepo, setScannedRepo] = useState<CuratedRepo | null>(null);

  const [curatedQuery, setCuratedQuery] = useState("");
  const [enrollingKey, setEnrollingKey] = useState<string | null>(null);
  const [enrollError, setEnrollError] = useState<string | null>(null);

  const closeRef = useRef<HTMLButtonElement>(null);
  const scanController = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  // Close on Escape, focus input on open, and restore previous focus on close
  useEffect(() => {
    if (!isOpen) {
      if (previousFocusRef.current) {
        previousFocusRef.current.focus({ preventScroll: true });
        previousFocusRef.current = null;
      }
      return;
    }

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusTimer = window.setTimeout(() => {
      const target = inputRef.current?.disabled ? closeRef.current : inputRef.current;
      target?.focus({ preventScroll: true });
    }, 60);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  // Live elapsed timer while scanning
  useEffect(() => {
    if (!isScanning) return;
    const startedAt = Date.now();
    setScanElapsedMs(0);
    const interval = window.setInterval(() => {
      setScanElapsedMs(Date.now() - startedAt);
    }, 100);
    return () => window.clearInterval(interval);
  }, [isScanning]);

  const enrolledKeys = useMemo(() => {
    const set = new Set<string>();
    for (const desk of enrolledDesks) {
      set.add(`${desk.repoFullName.toLowerCase()}::${desk.roleSlug.toLowerCase()}`);
    }
    return set;
  }, [enrolledDesks]);

  const filteredCurated = useMemo(() => {
    const q = curatedQuery.trim().toLowerCase();
    if (!q) return curatedRepos;
    return curatedRepos.filter((repo) => {
      if (repo.fullName.toLowerCase().includes(q)) return true;
      if (repo.language.toLowerCase().includes(q)) return true;
      if (repo.description.toLowerCase().includes(q)) return true;
      return repo.roles.some((r) => r.title.toLowerCase().includes(q));
    });
  }, [curatedRepos, curatedQuery]);

  const scan = useCallback(async (repo: string) => {
    scanController.current?.abort();
    const controller = new AbortController();
    scanController.current = controller;
    setScannedRepo(null);
    const trimmed = repo.trim();
    if (trimmed.length < 3) {
      setScanError("Enter a GitHub repository URL or owner/repo.");
      return;
    }

    setScanError(null);
    setEnrollError(null);
    setIsScanning(true);

    try {
      const response = await fetch("/api/repos/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repoInput: trimmed }),
        signal: controller.signal,
      });

      const data: unknown = await response.json();
      if (controller.signal.aborted) return;

      if (!response.ok) {
        const message =
          data &&
          typeof data === "object" &&
          "error" in data &&
          typeof (data as { error: unknown }).error === "string"
            ? (data as { error: string }).error
            : "Could not scan that repository.";
        setScanError(message);
        return;
      }

      const parsed = parseScannedRepo(data);
      if (!parsed) {
        setScanError("Unexpected scanner response format.");
        return;
      }
      setScannedRepo(parsed);
    } catch {
      if (controller.signal.aborted) return;
      setScanError("Network error while contacting the OpenDesk Scout scanner.");
    } finally {
      if (!controller.signal.aborted) setIsScanning(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setIsScanning(false);
    setRepoInput(initialRepoInput);
    setScanError(null);
    setEnrollError(null);
    setScannedRepo(null);
    setCuratedQuery("");
    const timer = initialRepoInput
      ? window.setTimeout(() => void scan(initialRepoInput), 0)
      : undefined;
    return () => {
      window.clearTimeout(timer);
      scanController.current?.abort();
    };
  }, [isOpen, initialRepoInput, scan]);

  async function handleEnroll(repo: CuratedRepo, role: DiscoveredRole) {
    const key = `${repo.fullName.toLowerCase()}::${role.slug.toLowerCase()}`;
    if (enrolledKeys.has(key) || enrollingKey !== null) return;

    setEnrollError(null);
    setEnrollingKey(key);

    try {
      await onEnrollRole({
        repoFullName: repo.fullName,
        repoUrl: repo.url,
        roleTitle: role.title,
        roleSlug: role.slug,
        accent: role.accent,
        orientationSummary: repo.orientationSummary,
        territoryPaths: role.territoryPaths,
        houseRules: repo.houseRules,
      });
    } catch (error) {
      setEnrollError(
        error instanceof Error
          ? error.message
          : "Failed to enroll in this role.",
      );
    } finally {
      setEnrollingKey(null);
    }
  }

  function renderRepoCard(repo: CuratedRepo, highlightBadge?: string) {
    return (
      <div
        key={repo.id}
        className="bg-card space-y-4 rounded-2xl p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <FolderGit2
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <h3 className="font-mono text-sm font-semibold text-foreground">
                {repo.fullName}
              </h3>
              {highlightBadge ? (
                <span className="rounded-md bg-brand-muted px-2 py-0.5 font-mono text-[11px] font-medium text-brand">
                  {highlightBadge}
                </span>
              ) : null}
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {repo.description}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2 font-mono text-xs text-muted-foreground">
            <span className="rounded-md bg-[#F8F1F0] px-2 py-0.5 text-foreground/85">
              {repo.language}
            </span>
            {repo.stars && <span className="inline-flex items-center gap-1 tabular-nums">
              <Star className="size-3 text-[#B45309]" aria-hidden="true" />
              {repo.stars}
            </span>}
            <a
              href={repo.url}
              target="_blank"
              rel="noreferrer"
              aria-label={`Open ${repo.fullName} on GitHub`}
              className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-[#F4EAE9] hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Orientation & House Rules */}
        <div className="rounded-xl bg-[#FBF6F5] p-3.5 text-xs">
          <p className="leading-relaxed text-foreground/90">
            {repo.orientationSummary}
          </p>
          {repo.houseRules.length > 0 ? (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[#E8DEDD] pt-2.5">
              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground">
                <Shield className="size-3" aria-hidden="true" />
                House rules:
              </span>
              {repo.houseRules.map((rule) => (
                <span
                  key={rule}
                  className="rounded bg-[#F8F1F0] px-2 py-0.5 font-mono text-[11px] text-muted-foreground"
                >
                  {rule}
                </span>
              ))}
            </div>
          ) : null}
        </div>

        {/* Discovered Roles Grid */}
        {repo.roles.length === 0 && (
          <div className="rounded-xl border border-dashed border-[#E8DEDD] p-4" role="status">
            <p className="text-sm font-semibold">No contributor areas found</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Scan another repository or{" "}
              <a href={repo.url} target="_blank" rel="noreferrer" className="text-brand underline">
                explore this project on GitHub
              </a>.
            </p>
          </div>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {repo.roles.map((role) => {
            const key = `${repo.fullName.toLowerCase()}::${role.slug.toLowerCase()}`;
            const isEnrolled = enrolledKeys.has(key);
            const isEnrolling = enrollingKey === key;

            return (
              <div
                key={role.id}
                className="flex flex-col justify-between gap-3 rounded-xl bg-[#F8F1F0] p-3.5 ring-1 ring-inset ring-[#E8DEDD]"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "size-2 rounded-full",
                          ACCENT_RING_CLASSES[role.accent],
                        )}
                        aria-hidden="true"
                      />
                      <span className="text-sm font-medium text-foreground">
                        {role.title}
                      </span>
                    </div>
                    {role.issueCount !== undefined && <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                      {role.issueCount}{" "}
                      {role.issueCount === 1 ? "issue" : "issues"}
                    </span>}
                  </div>

                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {role.summary}
                  </p>

                  <div className="flex flex-wrap gap-1">
                    {role.territoryPaths.slice(0, 3).map((path) => (
                      <span
                        key={path}
                        className="rounded bg-[#F8F1F0] px-1.5 py-0.5 font-mono text-[10px] text-foreground/80"
                      >
                        {path}
                      </span>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isEnrolled || enrollingKey !== null}
                  onClick={() => void handleEnroll(repo, role)}
                  className={cn(
                    "inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-[transform,background-color,opacity] duration-150 ease-out active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                    isEnrolled
                      ? "cursor-default bg-success/15 text-success ring-1 ring-inset ring-success/25"
                      : "glass-primary text-primary-foreground disabled:opacity-50",
                  )}
                >
                  {isEnrolled ? (
                    <>
                      <Check className="size-3.5" aria-hidden="true" />
                      <span>Enrolled</span>
                    </>
                  ) : isEnrolling ? (
                    <>
                      <StatusGlyphPulse />
                      <span>Claiming Desk…</span>
                    </>
                  ) : (
                    <>
                      <Plus className="size-3.5" aria-hidden="true" />
                      <span>Enroll in Role</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      aria-hidden={!isOpen}
      inert={!isOpen}
      className={cn(
        "fixed inset-0 z-50 flex justify-end transition-opacity duration-200 ease-out",
        isOpen
          ? "visible pointer-events-auto opacity-100"
          : "invisible pointer-events-none opacity-0",
      )}
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-[#141316]/35 backdrop-blur-xs"
        onClick={onClose}
      />

      {/* Drawer Panel */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="role-scanner-title"
        className={cn(
          "bg-popover relative z-10 flex h-full w-full max-w-2xl flex-col overflow-hidden transition-transform duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:translate-x-0",
          isOpen ? "translate-x-0" : "translate-x-8",
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-[#E8DEDD] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Compass className="size-4 text-brand" aria-hidden="true" />
            <div>
              <h2
                id="role-scanner-title"
                className="text-base font-semibold tracking-tight text-foreground"
              >
                Find a role
              </h2>
              <p className="text-xs text-muted-foreground">
                Find contributor roles in a public GitHub repository or choose a curated project.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            ref={closeRef}
            aria-label="Close role scanner"
            className="glass-control inline-flex size-10 items-center justify-center rounded-xl bg-[#F8F1F0] text-muted-foreground transition-colors hover:bg-[#EFE3E2] hover:text-foreground active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-6 py-5">
          {/* Custom GitHub Repo Scanner */}
          <section aria-label="Custom GitHub repository scanner" className="space-y-3">
            <div className="flex items-center justify-between">
              <label
                htmlFor="custom-repo-input"
                className="font-mono text-xs font-medium tracking-wider text-muted-foreground uppercase"
              >
                Scan Any GitHub Repository
              </label>
              <span className="font-mono text-[11px] text-muted-foreground">
                owner/repo or https://github.com/...
              </span>
            </div>

            <form
              onSubmit={(event) => {
                event.preventDefault();
                void scan(repoInput);
              }}
              className="flex flex-col gap-2.5 sm:flex-row"
            >
              <div className="relative flex-1">
                <GitBranch
                  className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  ref={inputRef}
                  id="custom-repo-input"
                  type="text"
                  value={repoInput}
                  onChange={(event) => setRepoInput(event.target.value)}
                  placeholder="e.g. openai/codex or vercel/next.js"
                  disabled={isScanning}
                  className="h-11 w-full rounded-xl bg-[#F8F1F0] pr-3.5 pl-10 font-mono text-sm text-foreground ring-1 ring-inset ring-[#E8DEDD] placeholder:text-muted-foreground/70 focus:outline-2 focus:outline-offset-0 focus:outline-brand disabled:opacity-60"
                />
              </div>

              <button
                type="submit"
                disabled={isScanning}
                className="glass-primary inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-5 text-sm font-medium text-primary-foreground transition-transform active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-60"
              >
                {isScanning ? (
                  <>
                    <StatusGlyphPulse />
                    <span>Scanning…</span>
                  </>
                ) : (
                  <span>Scan Repo</span>
                )}
              </button>
            </form>

            {/* Reserved live scanning status area */}
            {isScanning ? (
              <div
                role="status"
                aria-live="polite"
                className="flex items-center justify-between gap-3 rounded-xl bg-[#F8F1F0] px-4 py-3 text-xs ring-1 ring-inset ring-[#E8DEDD]"
              >
                <div className="flex items-center gap-3">
                  <StatusGlyphPulse />
                  <span className="text-foreground/90">
                    Scout inspecting CONTRIBUTING.md, CI workflows &amp; folder
                    structure…
                  </span>
                </div>
                <span className="font-mono text-muted-foreground tabular-nums">
                  {(scanElapsedMs / 1000).toFixed(1)}s
                </span>
              </div>
            ) : null}

            {scanError ? (
              <div
                role="alert"
                className="rounded-xl bg-destructive/12 px-4 py-2.5 text-xs text-destructive ring-1 ring-inset ring-destructive/25"
              >
                {scanError}
              </div>
            ) : null}

            {enrollError ? (
              <div
                role="alert"
                className="rounded-xl bg-destructive/12 px-4 py-2.5 text-xs text-destructive ring-1 ring-inset ring-destructive/25"
              >
                {enrollError}
              </div>
            ) : null}

            {scannedRepo ? (
              <div className="pt-1">
                {renderRepoCard(scannedRepo, scannedRepo.scanSource === "curated" ? "GitHub unavailable · Curated profile" : "GitHub scan")}
              </div>
            ) : null}
          </section>

          {/* Divider */}
          <div className="border-t border-[#E8DEDD]" />

          {scannedRepo ? (
            <button
              type="button"
              onClick={() => {
                setScannedRepo(null);
                setEnrollError(null);
              }}
              className="min-h-10 rounded-lg px-3 text-sm font-medium text-brand underline focus-visible:outline-2"
            >
              Browse curated projects
            </button>
          ) : !isScanning && (
            <section aria-label="Curated OSS repositories" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-mono text-xs font-medium tracking-wider text-muted-foreground uppercase">
                  Curated OSS Repos &amp; Roles
                </h3>

                <div className="relative w-full sm:w-60">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={curatedQuery}
                    onChange={(event) => setCuratedQuery(event.target.value)}
                    placeholder="Filter repos or roles…"
                    aria-label="Filter curated repositories or roles"
                    className="h-9 w-full rounded-lg bg-[#F8F1F0] pr-3 pl-8 text-xs text-foreground ring-1 ring-inset ring-[#E8DEDD] placeholder:text-muted-foreground/70 focus:outline-2 focus:outline-offset-0 focus:outline-brand"
                  />
                </div>
              </div>

              {filteredCurated.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#E8DEDD] py-8 text-center text-xs text-muted-foreground">
                  No curated repositories match &ldquo;{curatedQuery}&rdquo;. Try
                  scanning it directly above.
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredCurated.map((repo) => renderRepoCard(repo))}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
