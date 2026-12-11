import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, vi } from "vitest";

let dataDirectory: string;

beforeAll(() => {
  dataDirectory = mkdtempSync(path.join(tmpdir(), "opendesk-test-"));
  vi.stubEnv("OPENDESK_DATA_DIR", dataDirectory);
  vi.stubEnv("OPENDESK_ENABLE_LIVE_CODEX", "0");
  vi.stubEnv("GITHUB_PAT_TOKEN", "");
});

afterAll(() => {
  vi.unstubAllEnvs();
  rmSync(dataDirectory, { recursive: true, force: true });
});
