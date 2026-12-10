"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { CheckCircle2, Info, X } from "lucide-react";
import {
  CuratedRepoSchema,
  DeskSchema,
  type CuratedRepo,
  type Desk,
  type EnrollDeskInput,
} from "@/desk/types";
import {
  HarnessRuntimeInfoSchema,
  MissionSchema,
  type HarnessRuntimeInfo,
  type Mission,
  type MissionWorkbenchSession,
  type StartWorkbenchInput,
} from "@/mission/types";
import { MissionWorkbench } from "@/mission/ui/MissionWorkbench";
import type { ScopedIssueCard } from "@/harness/types";
import { UserProfileSchema, type UserProfile } from "@/profile/types";
import { HomeDashboard } from "@/profile/ui/HomeDashboard";
import { RoleScannerDrawer } from "@/desk/ui/RoleScannerDrawer";
import { DeskView } from "@/desk/ui/DeskView";

const DeskIntroScene = dynamic(() => import("./DeskIntroScene"), {
  ssr: false,
  loading: () => (
    <div className="flex h-screen w-screen items-center justify-center bg-[#0E1012]">
      <div className="flex items-center gap-2.5 font-mono text-xs text-muted-foreground">
        <span className="size-2 animate-pulse rounded-full bg-brand" />
        <span>Loading 3D Desk…</span>
      </div>
    </div>
  ),
});

const DashboardPayloadSchema = z.object({
  profile: UserProfileSchema,
  desks: z.array(DeskSchema),
  activeMission: MissionSchema.nullable().optional(),
  missions: z.array(MissionSchema),
  curatedRepos: z.array(CuratedRepoSchema),
  runtime: HarnessRuntimeInfoSchema.optional(),
});

const DesksMutationResponseSchema = z.object({
  desk: DeskSchema.optional(),
  desks: z.array(DeskSchema),
});

interface DashboardState {
  profile: UserProfile;
  desks: Desk[];
  missions: Mission[];
  curatedRepos: CuratedRepo[];
  runtime?: HarnessRuntimeInfo;
}

interface ToastNotice {
  id: number;
  kind: "success" | "info";
  message: string;
}

export function OpenDeskShell() {
  const [viewMode, setViewMode] = useState<"intro" | "dashboard">("intro");
  const [isDashboardVisible, setIsDashboardVisible] = useState(false);
  const [dashboard, setDashboard] = useState<DashboardState | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeDeskId, setActiveDeskId] = useState<string | null>(null);
  const [workbenchInput, setWorkbenchInput] =
    useState<StartWorkbenchInput | null>(null);
  const [workbenchOrigin, setWorkbenchOrigin] = useState<"dashboard" | "desk">(
    "dashboard",
  );
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [removingDeskId, setRemovingDeskId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const [isToastVisible, setIsToastVisible] = useState(false);

  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((kind: ToastNotice["kind"], message: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), kind, message });
    setIsToastVisible(true);
    toastTimerRef.current = window.setTimeout(() => {
      setIsToastVisible(false);
      toastTimerRef.current = null;
    }, 3600);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setIsToastVisible(false);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const fetchDashboard = useCallback(async () => {
    setLoadError(null);
    try {
      const response = await fetch("/api/dashboard", { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`Dashboard request failed (${response.status}).`);
      }
      const raw: unknown = await response.json();
      const parsed = DashboardPayloadSchema.safeParse(raw);
      if (!parsed.success) {
        throw new Error("Dashboard payload did not match expected schema.");
      }
      setDashboard({
        profile: parsed.data.profile,
        desks: parsed.data.desks,
        missions: parsed.data.missions,
        curatedRepos: parsed.data.curatedRepos,
        runtime: parsed.data.runtime,
      });
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : "Unable to load OpenDesk workspace.",
      );
    }
  }, []);

  useEffect(() => {
    void fetchDashboard();
  }, [fetchDashboard]);

  const handleEnterDashboard = useCallback(() => {
    setIsDashboardVisible(false);
    setViewMode("dashboard");
  }, []);

  useEffect(() => {
    if (viewMode !== "dashboard") return;
    const rafId = window.requestAnimationFrame(() => {
      setIsDashboardVisible(true);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [viewMode]);

  const handleStepBackToDesk = useCallback(() => {
    setIsScannerOpen(false);
    setWorkbenchInput(null);
    setActiveDeskId(null);
    setIsDashboardVisible(false);
    setViewMode("intro");
  }, []);

  const handleEnrollRole = useCallback(
    async (input: EnrollDeskInput) => {
      const response = await fetch("/api/desks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });

      const raw: unknown = await response.json();
      if (!response.ok) {
        const message =
          raw &&
          typeof raw === "object" &&
          "error" in raw &&
          typeof (raw as { error: unknown }).error === "string"
            ? (raw as { error: string }).error
            : "Could not enroll in role.";
        throw new Error(message);
      }

      const parsed = DesksMutationResponseSchema.safeParse(raw);
      if (!parsed.success) {
        throw new Error("Invalid response when creating Desk.");
      }

      setDashboard((prev) =>
        prev ? { ...prev, desks: parsed.data.desks } : prev,
      );
      setIsScannerOpen(false);
      showToast(
        "success",
        `Enrolled as ${input.roleTitle} @ ${input.repoFullName}`,
      );
    },
    [showToast],
  );

  const handleRemoveDesk = useCallback(
    async (deskId: string) => {
      setRemovingDeskId(deskId);
      try {
        const response = await fetch(
          `/api/desks?id=${encodeURIComponent(deskId)}`,
          { method: "DELETE" },
        );
        const raw: unknown = await response.json();
        if (!response.ok) {
          throw new Error("Could not remove Desk.");
        }
        const parsed = DesksMutationResponseSchema.safeParse(raw);
        if (parsed.success) {
          setDashboard((prev) =>
            prev ? { ...prev, desks: parsed.data.desks } : prev,
          );
          setActiveDeskId((prev) => (prev === deskId ? null : prev));
          showToast("info", "Desk removed from your workbench.");
        }
      } catch {
        showToast("info", "Unable to remove Desk right now.");
      } finally {
        setRemovingDeskId(null);
      }
    },
    [showToast],
  );

  const activeDesk =
    dashboard && activeDeskId
      ? (dashboard.desks.find((desk) => desk.id === activeDeskId) ?? null)
      : null;

  const handleResumeMission = useCallback(
    (mission: Mission) => {
      const matchingDesk = dashboard?.desks.find(
        (desk) => desk.id === mission.deskId,
      );
      const repoUrl =
        matchingDesk?.repoUrl ?? `https://github.com/${mission.repoFullName}`;

      setWorkbenchOrigin("dashboard");
      setWorkbenchInput({
        deskId: mission.deskId,
        repoFullName: mission.repoFullName,
        repoUrl,
        roleTitle: mission.roleTitle,
        issueNumber: mission.issueNumber,
        issueTitle: mission.title,
        issueUrl: `${repoUrl}/issues/${mission.issueNumber}`,
        blastRadiusFiles: mission.blastRadiusFiles,
        suggestedTestCommand: "npm test",
      });
    },
    [dashboard],
  );

  const handleOpenDesk = useCallback((desk: Desk) => {
    setWorkbenchInput(null);
    setActiveDeskId(desk.id);
  }, []);

  const handleStartMission = useCallback(
    (issue: ScopedIssueCard) => {
      if (!activeDesk) return;
      setWorkbenchOrigin("desk");
      setWorkbenchInput({
        deskId: activeDesk.id,
        repoFullName: activeDesk.repoFullName,
        repoUrl: activeDesk.repoUrl,
        roleTitle: activeDesk.roleTitle,
        issueNumber: issue.issueNumber,
        issueTitle: issue.title,
        issueUrl: issue.issueUrl,
        blastRadiusFiles: issue.blastRadiusFiles,
        suggestedTestCommand: issue.suggestedTestCommand,
      });
    },
    [activeDesk],
  );

  const handleBackFromWorkbench = useCallback(() => {
    setWorkbenchInput(null);
    if (workbenchOrigin === "dashboard") {
      setActiveDeskId(null);
    }
    void fetchDashboard();
  }, [workbenchOrigin, fetchDashboard]);

  const handlePrExported = useCallback(
    (session: MissionWorkbenchSession) => {
      showToast(
        "success",
        `Draft PR exported for #${session.issueNumber} — all verification gates passed!`,
      );
      void fetchDashboard();
    },
    [showToast, fetchDashboard],
  );

  if (viewMode === "intro") {
    return <DeskIntroScene onEnter={handleEnterDashboard} />;
  }

  return (
    <div
      className={`transition-opacity duration-200 ease-out motion-reduce:transition-none ${
        isDashboardVisible ? "opacity-100" : "opacity-0"
      }`}
    >
      {dashboard ? (
        workbenchInput ? (
          <MissionWorkbench
            initialInput={workbenchInput}
            backLabel={
              workbenchOrigin === "desk" && activeDesk
                ? "Back to Desk"
                : "Back to Dashboard"
            }
            onBack={handleBackFromWorkbench}
            onPrExported={handlePrExported}
          />
        ) : activeDesk ? (
          <DeskView
            desk={activeDesk}
            onBack={() => setActiveDeskId(null)}
            onStartMission={handleStartMission}
          />
        ) : (
          <>
            <HomeDashboard
              profile={dashboard.profile}
              desks={dashboard.desks}
              missions={dashboard.missions}
              runtime={dashboard.runtime}
              isRemovingDeskId={removingDeskId}
              onOpenScanner={() => setIsScannerOpen(true)}
              onStepBackToDesk={handleStepBackToDesk}
              onRemoveDesk={(id) => void handleRemoveDesk(id)}
              onResumeMission={handleResumeMission}
              onOpenDesk={handleOpenDesk}
            />
            <RoleScannerDrawer
              isOpen={isScannerOpen}
              curatedRepos={dashboard.curatedRepos}
              enrolledDesks={dashboard.desks}
              onClose={() => setIsScannerOpen(false)}
              onEnrollRole={handleEnrollRole}
            />
          </>
        )
      ) : (
        <div className="flex min-h-screen items-center justify-center bg-background px-6">
          <div className="bg-card max-w-md space-y-4 rounded-2xl p-6 text-center">
            {loadError ? (
              <>
                <p className="text-sm font-medium text-destructive">
                  {loadError}
                </p>
                <button
                  type="button"
                  onClick={() => void fetchDashboard()}
                  className="glass-primary inline-flex min-h-10 items-center rounded-xl px-4 text-xs font-medium text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  Retry
                </button>
              </>
            ) : (
              <div className="flex items-center justify-center gap-2.5 font-mono text-xs text-muted-foreground">
                <span className="size-2 animate-pulse rounded-full bg-brand" />
                <span>Loading OpenDesk workspace…</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Solid Glass status toast */}
      <div
        role="status"
        aria-live="polite"
        aria-hidden={!isToastVisible}
        className={`fixed right-5 bottom-5 z-50 max-w-md transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none ${
          isToastVisible && toast
            ? "pointer-events-auto translate-y-0 opacity-100"
            : "pointer-events-none translate-y-2 opacity-0"
        }`}
      >
        {toast ? (
          <div className="bg-popover flex items-center gap-3 rounded-xl px-4 py-3 text-xs text-foreground">
            {toast.kind === "success" ? (
              <CheckCircle2
                className="size-4 shrink-0 text-success"
                aria-hidden="true"
              />
            ) : (
              <Info
                className="size-4 shrink-0 text-brand"
                aria-hidden="true"
              />
            )}
            <span className="leading-relaxed">{toast.message}</span>
            <button
              type="button"
              tabIndex={isToastVisible ? 0 : -1}
              onClick={dismissToast}
              aria-label="Dismiss notification"
              className="ml-1 inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-white/[0.08] hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
