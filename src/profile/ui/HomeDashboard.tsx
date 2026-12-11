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
import type { Desk } from "@/desk/types";
import type {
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
  isRemovingDeskId: string | null;
  onOpenScanner: (repo?: string) => void;
  onStepBackToDesk: () => void;
  onRemoveDesk: (deskId: string) => void;
  onResumeMission: (mission: Mission) => void;
  onOpenDesk: (desk: Desk) => void;
}

type DashboardTab = "desks" | "missions";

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
      className="flex items-center gap-1.5 rounded-lg bg-[#F8F1F0] p-1.5"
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
              isPassed && "bg-[#F8F1F0] text-foreground/85",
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
  isRemovingDeskId,
  onOpenScanner,
  onStepBackToDesk,
  onRemoveDesk,
  onResumeMission,
  onOpenDesk,
}: HomeDashboardProps) {
  const [activeTab, setActiveTab] = useState<DashboardTab>("desks");
  const [repository, setRepository] = useState("");
  const [missionRoleFilter, setMissionRoleFilter] = useState<string>("All");

  const activeMission = useMemo(() => {
    return (
      missions.find((m) => m.status === "in_progress") ??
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

  const hasContributions = profile.verifiedPrCount > 0 || profile.heatmap.some((day) => day.count > 0);
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {/* Top Bar */}
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <FolderGit2 className="size-6 text-brand" aria-hidden="true" />
            <span className="text-xl font-semibold tracking-tight">OpenDesk</span>
          </div>

          <nav aria-label="Workspace navigation" className="studio-navigation segmented-dock max-w-full flex-wrap">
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
            <button type="button" className="segmented-item" onClick={() => onOpenScanner()}>
              <Plus className="size-3.5" aria-hidden="true" />
              Find a role
            </button>
            <button
              type="button"
              className="segmented-item"
              onClick={onStepBackToDesk}
              title="Return to the OpenDesk landing page"
            >
              <Monitor className="size-3.5" aria-hidden="true" />
              <span>Home</span>
            </button>
          </nav>
        </header>

        {activeTab === "desks" ? (
          <main className="space-y-8">
            {/* Lower Section: Your Desks */}
            <section aria-label="Your Desks" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-lg font-semibold tracking-tight text-foreground">
                    Your Desks
                  </h2>
                  <span className="rounded-md bg-[#F4EAE9] px-2 py-0.5 font-mono text-xs text-muted-foreground tabular-nums">
                    {desks.length}
                  </span>
                </div>

              </div>
              <p className="text-sm text-muted-foreground">Each desk pairs a repository with your contributor role. Open one to explore issues or start a feature.</p>

              {desks.length === 0 ? (
                <div className="ink-card max-w-2xl p-6">
                  <h3 className="text-lg font-semibold">Add a repository</h3>
                  <p className="mt-1 text-sm text-muted-foreground">Scan a public GitHub repository to choose your role.</p>
            <form className="mt-6 space-y-2" onSubmit={(event) => {
              event.preventDefault();
              if (repository.trim()) onOpenScanner(repository.trim());
            }}>
              <label htmlFor="studio-repo" className="text-sm font-medium">GitHub repository</label>
              <div className="flex flex-wrap gap-2">
                <input id="studio-repo" className="min-w-0 flex-auto rounded-xl border border-border px-3 py-2" placeholder="owner/repository or GitHub URL" value={repository} onChange={(event) => setRepository(event.target.value)} required />
                <button className="crimson-btn" disabled={!repository.trim()}>Scan repository <ArrowRight className="size-4" aria-hidden="true" /></button>
              </div>
            </form>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {desks.map((desk) => (
                    <article key={desk.id} className="ink-card-framed flex min-w-0 flex-col gap-4 p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-lg font-semibold [overflow-wrap:anywhere]">{desk.repoFullName}</h3>
                          <p data-accent={desk.accent} className="desk-role mt-2 w-fit max-w-full rounded-md px-2 py-0.5 text-sm font-medium [overflow-wrap:anywhere]">{desk.roleTitle}</p>
                        </div>
                        <button type="button" disabled={isRemovingDeskId === desk.id} onClick={() => onRemoveDesk(desk.id)} aria-label={`Remove ${desk.roleTitle} at ${desk.repoFullName}`} className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-destructive">
                          <Trash2 className="size-4" aria-hidden="true" />
                        </button>
                      </div>
                      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                        <span className="text-sm text-muted-foreground">{desk.totalMissions ? `${desk.completedMissions} of ${desk.totalMissions} missions completed` : "No missions yet"}</span>
                        <button type="button" className="crimson-btn" aria-label={`Open ${desk.roleTitle} desk for ${desk.repoFullName}`} onClick={() => onOpenDesk(desk)}>Open desk <ArrowRight className="size-4" aria-hidden="true" /></button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
            {(hasContributions || activeMission) && <section
              aria-label="Profile overview and active mission"
              className="grid grid-cols-1 gap-5 lg:grid-cols-12"
            >
              {/* Left 8 Cols: Developer Profile + Role-Filterable Activity Heatmap */}
              {hasContributions && <div className={cn("glass-panel rounded-2xl p-6", activeMission ? "lg:col-span-8" : "lg:col-span-12")}>
                <div className="flex flex-wrap items-start justify-between gap-4 pb-5">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-baseline gap-2.5">
                      <h1 className="text-xl font-semibold tracking-tight text-foreground">
                        {profile.displayName}
                      </h1>
                      {profile.handle && <span className="font-mono text-sm text-muted-foreground">
                        @{profile.handle.replace(/^@+/, "")}
                      </span>}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {profile.tagline}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-[#F8F1F0] px-3.5 py-2 text-right">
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

                    <div className="rounded-xl bg-[#F8F1F0] px-3.5 py-2 text-right">
                      <div className="flex items-center justify-end gap-1.5 font-mono text-lg font-semibold text-foreground tabular-nums">
                        <Flame
                          className="size-4 text-[#B45309]"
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

                <div className="border-t border-[#E8DEDD] pt-5">
                  <ActivityHeatmap heatmap={profile.heatmap} />
                </div>
              </div>}

              {/* Right 4 Cols: Continue Mission Solid Glass Card */}
              {activeMission && <div className={cn("bg-card flex flex-col justify-between rounded-2xl p-6", hasContributions ? "lg:col-span-4" : "lg:col-span-12")}>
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
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F4EAE9]">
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

                    <div className="mt-6 flex items-center justify-between gap-3 border-t border-[#E8DEDD] pt-4">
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
              </div>}
            </section>}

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
                          ? "bg-[#FCE9EC] text-[#B42137]"
                          : "bg-[#F8F1F0] text-muted-foreground hover:bg-[#EFE3E2] hover:text-foreground",
                      )}
                    >
                      {role}
                    </button>
                  );
                })}
              </div>
            </div>

            {filteredMissions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#E8DEDD] py-10 text-center text-sm text-muted-foreground">
                {missions.length === 0
                  ? "Open a desk and select an issue to start your first mission."
                  : "No missions match the selected role filter."}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E8DEDD] font-mono text-[11px] text-muted-foreground uppercase">
                      <th className="py-3 pr-4 font-medium">Mission</th>
                      <th className="py-3 pr-4 font-medium">Role @ Repo</th>
                      <th className="py-3 pr-4 font-medium">Difficulty</th>
                      <th className="py-3 pr-4 font-medium">Stage</th>
                      <th className="py-3 pr-4 font-medium">Checks</th>
                      <th className="py-3 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE6E5]">
                    {filteredMissions.map((mission) => (
                      <tr
                        key={mission.id}
                        className="transition-colors hover:bg-[#FBF6F5]"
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
                          <span className="rounded-md bg-[#F8F1F0] px-2 py-0.5 font-mono text-xs text-foreground/85">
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
                            className="glass-control inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#F8F1F0] px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-[#EFE3E2] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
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
