"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Flame,
  FolderGit2,
  GitPullRequest,
  Layers,
  ListChecks,
  Monitor,
  Play,
  Plus,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import type { Desk, RoleAccent } from "@/desk/types";
import type {
  HarnessRuntimeInfo,
  Mission,
  PipelineStage,
} from "@/mission/types";
import type { UserProfile } from "@/profile/types";
import { ActivityHeatmap } from "@/profile/ui/ActivityHeatmap";
import { cn } from "@/lib/cn";

export interface HomeDashboardProps {
  profile: UserProfile;
  desks: Desk[];
  missions: Mission[];
  runtime?: HarnessRuntimeInfo;
  isRemovingDeskId: string | null;
  onOpenScanner: () => void;
  onStepBackToDesk: () => void;
  onRemoveDesk: (deskId: string) => void;
  onResumeMission: (mission: Mission) => void;
  onOpenDesk: (desk: Desk) => void;
}

type DashboardTab = "desks" | "missions";

const ACCENT_DOT_CLASSES: Record<RoleAccent, string> = {
  teal: "bg-teal-400",
  amber: "bg-amber-400",
  emerald: "bg-emerald-400",
  sky: "bg-sky-400",
};

const STAGE_ORDER: readonly PipelineStage[] = ["red", "green", "verified"];

function StageBadge({ stage }: { stage: PipelineStage }) {
  if (stage === "red") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md bg-destructive/15 px-2 py-0.5 font-mono text-xs font-medium text-destructive">
        <AlertCircle className="size-3.5" aria-hidden="true" />
        Red
      </span>
    );
  }
  if (stage === "green") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md bg-success/15 px-2 py-0.5 font-mono text-xs font-medium text-success">
        <CheckCircle2 className="size-3.5" aria-hidden="true" />
        Green
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md bg-status-done/15 px-2 py-0.5 font-mono text-xs font-medium text-status-done">
      <ShieldCheck className="size-3.5" aria-hidden="true" />
      Verified
    </span>
  );
}

function PipelineHud({ stage }: { stage: PipelineStage }) {
  const activeIdx = STAGE_ORDER.indexOf(stage);
  const steps: ReadonlyArray<{ key: PipelineStage; num: string; label: string }> =
    [
      { key: "red", num: "1", label: "Red" },
      { key: "green", num: "2", label: "Green" },
      { key: "verified", num: "3", label: "Verified" },
    ];

  return (
    <div
      className="flex items-center gap-1.5 rounded-lg bg-white/[0.04] p-1.5"
      aria-label={`Pipeline stage: ${stage}`}
    >
      {steps.map((step, idx) => {
        const isCurrent = idx === activeIdx;
        const isPassed = idx < activeIdx;
        return (
          <div
            key={step.key}
            className={cn(
              "flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-1 font-mono text-[11px] font-medium transition-colors",
              isCurrent &&
                step.key === "red" &&
                "bg-destructive/20 text-destructive ring-1 ring-inset ring-destructive/30",
              isCurrent &&
                step.key === "green" &&
                "bg-success/20 text-success ring-1 ring-inset ring-success/30",
              isCurrent &&
                step.key === "verified" &&
                "bg-status-done/20 text-status-done ring-1 ring-inset ring-status-done/30",
              isPassed && "bg-white/[0.06] text-foreground/85",
              !isCurrent && !isPassed && "text-muted-foreground/70",
            )}
          >
            <span className="tabular-nums">{step.num}</span>
            <span>{step.label}</span>
          </div>
        );
      })}
    </div>
  );
}

export function HomeDashboard({
  profile,
  desks,
  missions,
  runtime,
  isRemovingDeskId,
  onOpenScanner,
  onStepBackToDesk,
  onRemoveDesk,
  onResumeMission,
  onOpenDesk,
}: HomeDashboardProps) {
  const [activeTab, setActiveTab] = useState<DashboardTab>("desks");
  const [missionRoleFilter, setMissionRoleFilter] = useState<string>("All");

  const activeMission = useMemo(() => {
    return (
      missions.find((m) => m.status === "in_progress") ??
      missions.find((m) => m.status === "available") ??
      missions[0] ??
      null
    );
  }, [missions]);

  const missionRoles = useMemo(() => {
    const seen = new Set<string>();
    const roles: string[] = [];
    for (const mission of missions) {
      if (!seen.has(mission.roleTitle)) {
        seen.add(mission.roleTitle);
        roles.push(mission.roleTitle);
      }
    }
    return roles;
  }, [missions]);

  const filteredMissions = useMemo(() => {
    if (missionRoleFilter === "All") return missions;
    return missions.filter((m) => m.roleTitle === missionRoleFilter);
  }, [missions, missionRoleFilter]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {/* Top Bar */}
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <span
              className="inline-block size-2.5 rounded-full bg-success"
              aria-hidden="true"
            />
            <span className="text-base font-semibold tracking-tight text-foreground">
              OpenDesk
            </span>
            <span
              title={
                runtime?.mode === "live"
                  ? `Connected to live Codex CLI harness (sandbox: ${runtime.sandboxRoot})`
                  : "Running in deterministic local simulation mode"
              }
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 font-mono text-[11px] font-medium ring-1 ring-inset",
                runtime?.mode === "live"
                  ? "bg-emerald-500/12 text-emerald-300 ring-emerald-400/25"
                  : "bg-white/[0.06] text-muted-foreground ring-white/[0.08]",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "size-1.5 shrink-0 rounded-full",
                  runtime?.mode === "live" ? "bg-emerald-400" : "bg-teal-400",
                )}
              />
              <span>
                {runtime?.mode === "live" ? "Live Codex" : "Simulation Mode"}
              </span>
            </span>
            <span
              title="Desks, mission sessions, and activity heatmap persist locally in .opendesk-data/"
              className="hidden rounded-md bg-white/[0.05] px-2 py-0.5 font-mono text-[11px] text-muted-foreground/90 ring-1 ring-inset ring-white/[0.07] sm:inline-block"
            >
              Local Persistence
            </span>
          </div>

          <nav aria-label="Workspace navigation" className="segmented-dock">
            <button
              type="button"
              className="segmented-item"
              aria-current={activeTab === "desks" ? "page" : undefined}
              onClick={() => setActiveTab("desks")}
            >
              <Layers className="size-3.5" aria-hidden="true" />
              <span>Desks</span>
            </button>
            <button
              type="button"
              className="segmented-item"
              aria-current={activeTab === "missions" ? "page" : undefined}
              onClick={() => setActiveTab("missions")}
            >
              <ListChecks className="size-3.5" aria-hidden="true" />
              <span>Missions</span>
            </button>
            <button
              type="button"
              className="segmented-item"
              onClick={onStepBackToDesk}
              title="Step back out to the 3D Desk"
            >
              <Monitor className="size-3.5" aria-hidden="true" />
              <span>Desk View</span>
            </button>
          </nav>
        </header>

        {activeTab === "desks" ? (
          <main className="space-y-8">
            {/* Upper 12-Col Grid */}
            <section
              aria-label="Profile overview and active mission"
              className="grid grid-cols-1 gap-5 lg:grid-cols-12"
            >
              {/* Left 8 Cols: Developer Profile + Role-Filterable Activity Heatmap */}
              <div className="glass-panel rounded-2xl p-6 lg:col-span-8">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-5">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-baseline gap-2.5">
                      <h1 className="text-xl font-semibold tracking-tight text-foreground">
                        {profile.displayName}
                      </h1>
                      <span className="font-mono text-sm text-muted-foreground">
                        @{profile.handle}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {profile.tagline}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-white/[0.04] px-3.5 py-2 text-right">
                      <div className="flex items-center justify-end gap-1.5 font-mono text-lg font-semibold text-foreground tabular-nums">
                        <GitPullRequest
                          className="size-4 text-success"
                          aria-hidden="true"
                        />
                        {profile.verifiedPrCount}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        Verified PRs
                      </div>
                    </div>

                    <div className="rounded-xl bg-white/[0.04] px-3.5 py-2 text-right">
                      <div className="flex items-center justify-end gap-1.5 font-mono text-lg font-semibold text-foreground tabular-nums">
                        <Flame
                          className="size-4 text-amber-400"
                          aria-hidden="true"
                        />
                        {profile.streakDays}d
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        Streak
                      </div>
                    </div>
                  </div>
                </div>

                <div className="border-t border-white/[0.07] pt-5">
                  <ActivityHeatmap heatmap={profile.heatmap} />
                </div>
              </div>

              {/* Right 4 Cols: Continue Mission Solid Glass Card */}
              <div className="bg-card flex flex-col justify-between rounded-2xl p-6 lg:col-span-4">
                {activeMission ? (
                  <>
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                          Continue Mission
                        </span>
                        <StageBadge stage={activeMission.stage} />
                      </div>

                      <div className="space-y-1.5">
                        <h2 className="line-clamp-2 break-words text-lg leading-snug font-semibold text-foreground">
                          <span className="font-mono text-muted-foreground tabular-nums">
                            #{activeMission.issueNumber}
                          </span>{" "}
                          {activeMission.title}
                        </h2>
                        <p className="font-mono text-xs text-muted-foreground">
                          {activeMission.roleTitle} @{" "}
                          {activeMission.repoFullName}
                        </p>
                      </div>

                      <PipelineHud stage={activeMission.stage} />

                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">
                            Local verification gates
                          </span>
                          <span className="font-mono font-medium text-foreground tabular-nums">
                            {activeMission.checksPassed}/
                            {activeMission.checksTotal} checks
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                          <div
                            className="h-full w-full origin-left rounded-full bg-success transition-transform duration-200 ease-out"
                            style={{
                              transform: `scaleX(${
                                Math.min(
                                  100,
                                  Math.round(
                                    (activeMission.checksPassed /
                                      activeMission.checksTotal) *
                                      100,
                                  ),
                                ) / 100
                              })`,
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="mt-6 flex items-center justify-between gap-3 border-t border-white/[0.07] pt-4">
                      <span className="font-mono text-xs text-muted-foreground">
                        {activeMission.blastRadiusFiles.length} scoped{" "}
                        {activeMission.blastRadiusFiles.length === 1
                          ? "file"
                          : "files"}
                      </span>
                      <button
                        type="button"
                        onClick={() => onResumeMission(activeMission)}
                        className="glass-primary inline-flex min-h-11 items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium text-primary-foreground transition-transform duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                      >
                        <Play className="size-3.5 fill-current" aria-hidden="true" />
                        <span>Resume</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="flex h-full flex-col items-start justify-between gap-6">
                    <div className="space-y-2">
                      <span className="font-mono text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                        Continue Mission
                      </span>
                      <h2 className="text-lg font-semibold text-foreground">
                        No mission in progress
                      </h2>
                      <p className="text-sm text-muted-foreground">
                        Claim a Desk role below or scan any GitHub repository to
                        start a verified Red → Green → Verified mission.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onOpenScanner}
                      className="glass-control inline-flex min-h-11 items-center gap-2 rounded-xl bg-white/[0.07] px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-white/[0.12] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                    >
                      <Plus className="size-4" aria-hidden="true" />
                      <span>Find a Role</span>
                    </button>
                  </div>
                )}
              </div>
            </section>

            {/* Lower Section: Your Desks */}
            <section aria-label="Your Desks" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-lg font-semibold tracking-tight text-foreground">
                    Your Desks
                  </h2>
                  <span className="rounded-md bg-white/[0.07] px-2 py-0.5 font-mono text-xs text-muted-foreground tabular-nums">
                    {desks.length}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={onOpenScanner}
                  className="moss-pill text-sm font-medium"
                >
                  <span>Find a Role</span>
                  <span className="moss-pill-well" aria-hidden="true">
                    <Plus className="size-4" />
                  </span>
                </button>
              </div>

              {desks.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] px-6 py-12 text-center">
                  <div className="mx-auto flex max-w-md flex-col items-center gap-4">
                    <div className="glass-control flex size-12 items-center justify-center rounded-xl bg-white/[0.05] text-muted-foreground">
                      <FolderGit2 className="size-6" aria-hidden="true" />
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="text-base font-semibold text-foreground">
                        Empty Desk
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        You haven&apos;t claimed a role yet. Paste any GitHub
                        repository to dynamically discover roles, or pick from
                        curated OSS projects.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onOpenScanner}
                      className="moss-pill mt-1 text-sm font-medium"
                    >
                      <span>Find a Role</span>
                      <span className="moss-pill-well" aria-hidden="true">
                        <ArrowRight className="size-4" />
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {desks.map((desk) => {
                    const progressPct =
                      desk.totalMissions > 0
                        ? Math.min(
                            100,
                            Math.round(
                              (desk.completedMissions / desk.totalMissions) *
                                100,
                            ),
                          )
                        : 0;
                    const isRemoving = isRemovingDeskId === desk.id;

                    return (
                      <article
                        key={desk.id}
                        className="bg-card flex flex-col justify-between rounded-2xl p-5"
                      >
                        <div className="space-y-3.5">
                          {/* Pass top row */}
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className={cn(
                                  "size-2 rounded-full",
                                  ACCENT_DOT_CLASSES[desk.accent],
                                )}
                                aria-hidden="true"
                              />
                              <span className="font-mono text-[11px] text-muted-foreground uppercase">
                                {desk.status}
                              </span>
                            </div>

                            <button
                              type="button"
                              disabled={isRemoving}
                              onClick={() => onRemoveDesk(desk.id)}
                              aria-label={`Remove ${desk.roleTitle} at ${desk.repoFullName}`}
                              title="Remove Desk"
                              className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground/70 transition-colors hover:bg-destructive/15 hover:text-destructive active:scale-[0.95] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-40"
                            >
                              <Trash2 className="size-3.5" aria-hidden="true" />
                            </button>
                          </div>

                          {/* Role @ Repo */}
                          <div className="space-y-1">
                            <h3 className="truncate text-base font-semibold tracking-tight text-foreground">
                              {desk.roleTitle}
                            </h3>
                            <p className="truncate font-mono text-xs text-muted-foreground">
                              @ {desk.repoFullName}
                            </p>
                          </div>

                          <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                            {desk.orientationSummary}
                          </p>

                          {/* Territory path chips */}
                          <div className="flex flex-wrap gap-1.5">
                            {desk.territoryPaths.slice(0, 3).map((path) => (
                              <span
                                key={path}
                                className="max-w-full truncate rounded-md bg-white/[0.06] px-2 py-0.5 font-mono text-[11px] text-foreground/85"
                              >
                                {path}
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* Pass Footer */}
                        <div className="mt-5 space-y-3 border-t border-white/[0.07] pt-4">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-mono text-muted-foreground tabular-nums">
                              {desk.verifiedPrCount} verified{" "}
                              {desk.verifiedPrCount === 1 ? "PR" : "PRs"}
                            </span>
                            <span className="font-mono text-foreground tabular-nums">
                              {desk.completedMissions}/{desk.totalMissions}{" "}
                              missions
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                            <div
                              className="h-full w-full origin-left rounded-full bg-brand transition-transform duration-200 ease-out"
                              style={{ transform: `scaleX(${progressPct / 100})` }}
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => onOpenDesk(desk)}
                            className="glass-control group/btn flex min-h-10 w-full items-center justify-between rounded-xl bg-white/[0.05] px-3.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-white/[0.1] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                          >
                            <span>Open Desk Brief</span>
                            <ArrowRight
                              className="size-3.5 text-muted-foreground transition-transform [@media(hover:hover)_and_(pointer:fine)]:group-hover/btn:translate-x-0.5"
                              aria-hidden="true"
                            />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </main>
        ) : (
          /* Missions Tab View */
          <main className="glass-panel rounded-2xl p-6">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-lg font-semibold tracking-tight text-foreground">
                  Mission Portfolio
                </h1>
                <p className="text-sm text-muted-foreground">
                  Active and verified contributions across your enrolled Desks.
                </p>
              </div>

              <div
                className="flex flex-wrap items-center gap-1.5"
                role="group"
                aria-label="Filter missions by role"
              >
                {["All", ...missionRoles].map((role) => {
                  const isSelected = missionRoleFilter === role;
                  return (
                    <button
                      key={role}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setMissionRoleFilter(role)}
                      className={cn(
                        "min-h-8 rounded-md px-3 py-1 text-xs font-medium transition-colors active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                        isSelected
                          ? "bg-[#ecece6] text-[#111315]"
                          : "bg-white/[0.05] text-muted-foreground hover:bg-white/[0.1] hover:text-foreground",
                      )}
                    >
                      {role}
                    </button>
                  );
                })}
              </div>
            </div>

            {filteredMissions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/15 py-10 text-center text-sm text-muted-foreground">
                No missions match the selected role filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/[0.08] font-mono text-[11px] text-muted-foreground uppercase">
                      <th className="py-3 pr-4 font-medium">Mission</th>
                      <th className="py-3 pr-4 font-medium">Role @ Repo</th>
                      <th className="py-3 pr-4 font-medium">Difficulty</th>
                      <th className="py-3 pr-4 font-medium">Stage</th>
                      <th className="py-3 pr-4 font-medium">Checks</th>
                      <th className="py-3 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {filteredMissions.map((mission) => (
                      <tr
                        key={mission.id}
                        className="transition-colors hover:bg-white/[0.025]"
                      >
                        <td className="py-3.5 pr-4">
                          <div className="font-medium text-foreground">
                            <span className="font-mono text-muted-foreground tabular-nums">
                              #{mission.issueNumber}
                            </span>{" "}
                            {mission.title}
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                            {mission.blastRadiusFiles.slice(0, 2).join(", ")}
                            {mission.blastRadiusFiles.length > 2
                              ? ` +${mission.blastRadiusFiles.length - 2}`
                              : ""}
                          </div>
                        </td>
                        <td className="py-3.5 pr-4 font-mono text-xs text-muted-foreground">
                          <span className="text-foreground/90">
                            {mission.roleTitle}
                          </span>{" "}
                          @ {mission.repoFullName}
                        </td>
                        <td className="py-3.5 pr-4">
                          <span className="rounded-md bg-white/[0.06] px-2 py-0.5 font-mono text-xs text-foreground/85">
                            {mission.difficulty}
                          </span>
                        </td>
                        <td className="py-3.5 pr-4">
                          <StageBadge stage={mission.stage} />
                        </td>
                        <td className="py-3.5 pr-4 font-mono text-xs text-foreground tabular-nums">
                          {mission.checksPassed}/{mission.checksTotal}
                        </td>
                        <td className="py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => onResumeMission(mission)}
                            className="glass-control inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-white/[0.12] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                          >
                            <span>
                              {mission.status === "completed"
                                ? "Receipt"
                                : "Resume"}
                            </span>
                            <ArrowRight
                              className="size-3"
                              aria-hidden="true"
                            />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </main>
        )}
      </div>
    </div>
  );
}
