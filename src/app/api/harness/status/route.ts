import { NextResponse } from "next/server";

import { detectHarnessRuntime } from "@/harness/runtime/codex-runner";

export async function GET(): Promise<NextResponse> {
  return NextResponse.json({
    runtime: detectHarnessRuntime(),
  });
}
