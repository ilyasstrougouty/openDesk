import { readMissions, writeMissions } from "@/mission/repo/mission-store";
import { listWorkbenchSessions } from "@/mission/repo/workbench-store";
import { MissionSchema, type Mission } from "@/mission/types";

export function listMissions(): Mission[] {
  const missions = readMissions();
  for (const session of listWorkbenchSessions()) {
    const index = missions.findIndex(
      (mission) => mission.deskId === session.deskId && mission.issueNumber === session.issueNumber,
    );
    const existing = missions[index];
    const checks = [
      session.gates.linterPassed,
      session.gates.existingTestsPassed,
      session.gates.acceptanceTestPassed,
      session.gates.diffHygienePassed,
    ];
    const mission: Mission = {
      id: existing?.id ?? `mission-${session.deskId}-${session.issueNumber}`,
      deskId: session.deskId,
      repoFullName: session.repoFullName,
      roleTitle: session.roleTitle,
      issueNumber: session.issueNumber,
      title: session.issueTitle,
      difficulty: existing?.difficulty ?? "Medium",
      blastRadiusFiles: existing?.blastRadiusFiles.length ? existing.blastRadiusFiles : session.receipt.filesChanged,
      stage: session.stage,
      checksPassed: checks.filter(Boolean).length,
      checksTotal: checks.length,
      status: session.prStatus === "exported" ? "completed" : "in_progress",
      updatedAt: session.updatedAt,
    };
    if (index === -1) missions.push(mission);
    else missions[index] = mission;
  }
  return missions.sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
}

export function getActiveMission(): Mission | null {
  const missions = listMissions();
  return missions.find((mission) => mission.status === "in_progress") ?? null;
}

export function listMissionsByDesk(deskId: string): Mission[] {
  return listMissions().filter((mission) => mission.deskId === deskId);
}

export function markMissionCompleted(
  deskId: string,
  issueNumber: number,
  title: string,
  repoFullName: string,
  roleTitle: string,
): Mission {
  const missions = readMissions();
  const now = new Date().toISOString();
  const existingIndex = missions.findIndex(
    (mission) =>
      mission.issueNumber === issueNumber &&
      mission.deskId === deskId,
  );

  if (existingIndex !== -1) {
    const existing = missions[existingIndex];
    const updated: Mission = MissionSchema.parse({
      ...existing,
      deskId,
      repoFullName,
      roleTitle,
      title,
      stage: "verified",
      checksPassed: existing.checksTotal,
      status: "completed",
      updatedAt: now,
    });
    missions.splice(existingIndex, 1);
    missions.unshift(updated);
    writeMissions(missions);
    return updated;
  }

  const created: Mission = MissionSchema.parse({
    id: `mission-${deskId}-${issueNumber}`,
    deskId,
    repoFullName,
    roleTitle,
    issueNumber,
    title,
    difficulty: "Medium",
    blastRadiusFiles: [],
    stage: "verified",
    checksPassed: 4,
    checksTotal: 4,
    status: "completed",
    updatedAt: now,
  });

  missions.unshift(created);
  writeMissions(missions);
  return created;
}
