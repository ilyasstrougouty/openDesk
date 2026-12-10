import { NextResponse } from "next/server";

import { scanRepository } from "@/desk/service/desk-service";
import { RepoScanRequestSchema } from "@/desk/types";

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

  const parsed = RepoScanRequestSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Invalid repository input.";
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  try {
    const repo = await scanRepository(parsed.data.repoInput);
    return NextResponse.json({ repo });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to scan repository.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
