import { readMissions, writeMissions } from "@/mission/repo/mission-store";
import { MissionSchema, type Mission } from "@/mission/types";

export function listMissions(): Mission[] {
  return readMissions();
}

export function getActiveMission(): Mission | null {
  const missions = readMissions();
  return missions.find((mission) => mission.status === "in_progress") ?? null;
}

export function listMissionsByDesk(deskId: string): Mission[] {
  return readMissions().filter((mission) => mission.deskId === deskId);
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
      (mission.deskId === deskId ||
        mission.repoFullName.toLowerCase() === repoFullName.toLowerCase()),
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
