import { NextResponse } from "next/server";

import { enrollDesk, listDesks, removeDesk } from "@/desk/service/desk-service";
import { EnrollDeskInputSchema } from "@/desk/types";

export async function GET(): Promise<NextResponse> {
  return NextResponse.json({ desks: listDesks() });
}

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

  const parsed = EnrollDeskInputSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Invalid desk enrollment payload.";
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  const desk = enrollDesk(parsed.data);
  return NextResponse.json({ desk, desks: listDesks() });
}

export async function DELETE(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id")?.trim();

  if (!id) {
    return NextResponse.json(
      { error: "Missing required query parameter: id." },
      { status: 400 },
    );
  }

  const removed = removeDesk(id);
  if (!removed) {
    return NextResponse.json(
      { error: `Desk "${id}" not found.` },
      { status: 404 },
    );
  }

  return NextResponse.json({ removedId: id, desks: listDesks() });
}
