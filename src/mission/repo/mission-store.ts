import { readJsonFile, writeJsonFile } from "@/lib/json-store";
import type { Mission } from "@/mission/types";

const MISSIONS_FILE = "missions.json";

function cloneMission(mission: Mission): Mission {
  return {
    ...mission,
    blastRadiusFiles: [...mission.blastRadiusFiles],
  };
}

export function readMissions(): Mission[] {
  const stored = readJsonFile<Mission[] | null>(MISSIONS_FILE, null);
  if (Array.isArray(stored)) {
    return stored.map(cloneMission);
  }
  return [];
}

export function writeMissions(missions: Mission[]): Mission[] {
  const cloned = missions.map(cloneMission);
  writeJsonFile(MISSIONS_FILE, cloned);
  return cloned.map(cloneMission);
}
