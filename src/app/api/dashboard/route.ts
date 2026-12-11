import { NextResponse } from "next/server";

import { getCuratedRepos, listDesks } from "@/desk/service/desk-service";
import { detectHarnessRuntime } from "@/harness/runtime/codex-runner";
import { listMissions } from "@/mission/service/mission-service";
import { getProfile } from "@/profile/service/profile-service";

export async function GET(): Promise<NextResponse> {
  const profile = getProfile();
  const desks = listDesks();
  const missions = listMissions();
  const activeMission = missions.find((mission) => mission.status === "in_progress") ?? null;
  const curatedRepos = getCuratedRepos();
  const runtime = detectHarnessRuntime();

  return NextResponse.json({
    profile,
    desks,
    activeMission,
    missions,
    curatedRepos,
    runtime,
  });
}
