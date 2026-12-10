import { NextResponse } from "next/server";

import {
  applyWorkbenchAction,
  WorkbenchServiceError,
} from "@/mission/service/workbench-service";
import { WorkbenchActionInputSchema } from "@/mission/types";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await context.params;
  const trimmedId = id.trim();

  if (!trimmedId) {
    return NextResponse.json(
      { error: "Missing workbench session id." },
      { status: 400 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 },
    );
  }

  const parsed = WorkbenchActionInputSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue =
      parsed.error.issues[0]?.message ?? "Invalid workbench action payload.";
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  try {
    const session = applyWorkbenchAction(trimmedId, parsed.data);
    return NextResponse.json({ session }, { status: 200 });
  } catch (error) {
    if (error instanceof WorkbenchServiceError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode },
      );
    }
    throw error;
  }
}
