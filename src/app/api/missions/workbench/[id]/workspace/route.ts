import { NextResponse } from "next/server";
import {
  getWorkspaceState,
  runWorkspaceAction,
  WorkspaceGateError,
} from "@/mission/runtime/workspace";
import { WorkspaceActionSchema } from "@/mission/types/workspace";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const trimmedId = id?.trim() ?? "";
    if (!trimmedId) {
      return NextResponse.json(
        { error: "Workbench session id is required." },
        { status: 400 },
      );
    }

    const workspace = await getWorkspaceState(trimmedId);
    return NextResponse.json({ workspace }, { status: 200 });
  } catch (error) {
    if (error instanceof WorkspaceGateError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode },
      );
    }
    const message =
      error instanceof Error
        ? error.message
        : "Failed to load workspace gate state.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const trimmedId = id?.trim() ?? "";
    if (!trimmedId) {
      return NextResponse.json(
        { error: "Workbench session id is required." },
        { status: 400 },
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 },
      );
    }

    const parsed = WorkspaceActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Invalid workspace action input.",
        },
        { status: 400 },
      );
    }

    const workspace = await runWorkspaceAction(trimmedId, parsed.data);
    return NextResponse.json({ workspace }, { status: 200 });
  } catch (error) {
    if (error instanceof WorkspaceGateError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode },
      );
    }
    const message =
      error instanceof Error
        ? error.message
        : "Failed to execute workspace gate action.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
