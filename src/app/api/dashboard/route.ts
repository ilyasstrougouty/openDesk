import { NextResponse } from "next/server";

import { getCuratedRepos, listDesks } from "@/desk/service/desk-service";
import { detectHarnessRuntime } from "@/harness/runtime/codex-runner";
import { getActiveMission, listMissions } from "@/mission/service/mission-service";
import { getProfile } from "@/profile/service/profile-service";

export async function GET(): Promise<NextResponse> {
  const profile = getProfile();
  const desks = listDesks();
  const activeMission = getActiveMission();
  const missions = listMissions();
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
