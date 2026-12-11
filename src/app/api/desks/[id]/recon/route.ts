import { NextResponse } from "next/server";

import { listDesks } from "@/desk/service/desk-service";
import { runDeskScout } from "@/harness/service/scout-service";

import type { DeskReconResponse } from "@/harness/types";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await context.params;
  const trimmedId = id.trim();

  const desk = listDesks().find((item) => item.id === trimmedId);
  if (!desk) {
    return NextResponse.json({ error: "Desk not found." }, { status: 404 });
  }

  const recon = await runDeskScout(desk);
  return NextResponse.json<DeskReconResponse>({ recon }, { status: 200 });
}
