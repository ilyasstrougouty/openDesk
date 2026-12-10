import { NextResponse } from "next/server";

import { startOrGetWorkbenchSession } from "@/mission/service/workbench-service";
import { StartWorkbenchInputSchema } from "@/mission/types";

export async function POST(request: Request): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 },
    );
  }

  const parsed = StartWorkbenchInputSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue =
      parsed.error.issues[0]?.message ?? "Invalid workbench start payload.";
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  const session = startOrGetWorkbenchSession(parsed.data);
  return NextResponse.json({ session }, { status: 200 });
}
