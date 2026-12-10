import { readMissions } from "@/mission/repo/mission-store";
import type { Mission } from "@/mission/types";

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
