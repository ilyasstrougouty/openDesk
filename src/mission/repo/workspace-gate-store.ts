import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { z } from "zod";
import { readJsonFile, resolveDataDir, writeJsonFile } from "@/lib/json-store";
import { VerificationGatesSchema } from "@/mission/types";
import {
  WorkspaceCheckSchema,
  WorkspaceMentorHintSchema,
} from "@/mission/types/workspace";

const WORKSPACE_GATES_FILE = "workspace-gates.json";

export const StoredWorkspaceQuestionSchema = z.object({
  id: z.string(),
  question: z.string(),
  options: z.array(z.string()).min(2),
  correctIndex: z.number().int().nonnegative(),
});

export type StoredWorkspaceQuestion = z.infer<
  typeof StoredWorkspaceQuestionSchema
>;

export const StoredWorkspaceGateRecordSchema = z.object({
  sessionId: z.string(),
  prepared: z.boolean(),
  workspacePath: z.string(),
  displayPath: z.string(),
  branch: z.string(),
  lockedTestFile: z.string(),
  lockedTestContent: z.string(),
  lockedTestSha256: z.string(),
  baseCommit: z.string().optional(),
  verifiedCommit: z.string().optional(),
  approvedCommit: z.string().optional(),
  diff: z.string(),
  changedFiles: z.array(z.string()),
  gates: VerificationGatesSchema,
  checks: z.array(WorkspaceCheckSchema),
  mentorHints: z.array(WorkspaceMentorHintSchema),
  storedQuestions: z.array(StoredWorkspaceQuestionSchema),
  reviewFeedback: z.string().optional(),
  pushed: z.boolean(),
  compareUrl: z.string().optional(),
  updatedAt: z.string(),
});

export type StoredWorkspaceGateRecord = z.infer<
  typeof StoredWorkspaceGateRecordSchema
>;

export const QaFixtureSchema = z.object({
  file: z.string().min(1),
  content: z.string(),
});

export type QaFixture = z.infer<typeof QaFixtureSchema>;

function readAllRecords(): Record<string, StoredWorkspaceGateRecord> {
  const raw = readJsonFile<Record<string, unknown>>(WORKSPACE_GATES_FILE, {});
  const out: Record<string, StoredWorkspaceGateRecord> = {};
  for (const [key, value] of Object.entries(raw)) {
    const parsed = StoredWorkspaceGateRecordSchema.safeParse(value);
    if (parsed.success) {
      out[key] = parsed.data;
    }
  }
  return out;
}

export function getWorkspaceGateRecord(
  sessionId: string,
): StoredWorkspaceGateRecord | undefined {
  const records = readAllRecords();
  return records[sessionId];
}

export function saveWorkspaceGateRecord(
  record: StoredWorkspaceGateRecord,
): StoredWorkspaceGateRecord {
  const validated = StoredWorkspaceGateRecordSchema.parse(record);
  const records = readAllRecords();
  records[validated.sessionId] = validated;
  writeJsonFile(WORKSPACE_GATES_FILE, records);
  return validated;
}

function sanitizeRepoSlugPart(repoFullName: string): string {
  const rawRepo =
    repoFullName
      .split("/")
      .map((part) => part.trim())
      .filter(Boolean)
      .pop() ?? "repo";
  const cleaned = rawRepo
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[.-]+|[.-]+$/g, "");
  if (!cleaned || cleaned === "." || cleaned === "..") {
    return "repo";
  }
  return cleaned;
}

export function resolveWorkspaceLocation(
  repoFullName: string,
  issueNumber: number,
): {
  folderSlug: string;
  workspacePath: string;
  displayPath: string;
} {
  if (!Number.isInteger(issueNumber) || issueNumber <= 0) {
    throw new Error(`Invalid issue number: ${String(issueNumber)}`);
  }
  const repoName = sanitizeRepoSlugPart(repoFullName);
  const folderSlug = `${repoName}-issue-${issueNumber}`;
  const displayPath = `~/opendesk-workspaces/${folderSlug}`;

  const hasDataOverride = Boolean(process.env.OPENDESK_DATA_DIR?.trim());
  const workspaceRoot = hasDataOverride
    ? path.resolve(resolveDataDir(), "workspaces")
    : path.resolve(os.homedir(), "opendesk-workspaces");

  const workspacePath = path.resolve(workspaceRoot, folderSlug);
  const relative = path.relative(workspaceRoot, workspacePath);
  if (
    !relative ||
    relative.startsWith("..") ||
    path.isAbsolute(relative) ||
    path.dirname(workspacePath) !== workspaceRoot
  ) {
    throw new Error("Invalid workspace directory slug.");
  }

  return { folderSlug, workspacePath, displayPath };
}

export function loadWorkspaceQaFixture(
  repoFullName: string,
  issueNumber: number,
): QaFixture | null {
  if (!Number.isInteger(issueNumber) || issueNumber <= 0) {
    return null;
  }
  const segments = repoFullName
    .split("/")
    .map((segment) => segment.trim())
    .filter(Boolean);
  if (segments.length !== 2) {
    return null;
  }
  if (
    segments.some(
      (segment) =>
        segment === "." ||
        segment === ".." ||
        segment.includes("\\") ||
        segment.includes(":"),
    )
  ) {
    return null;
  }

  const qaRoot = path.resolve(resolveDataDir(), "qa");
  const fixturePath = path.resolve(
    qaRoot,
    segments[0],
    segments[1],
    `${issueNumber}.json`,
  );
  const relative = path.relative(qaRoot, fixturePath);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    return null;
  }

  try {
    if (!fs.existsSync(fixturePath)) {
      return null;
    }
    const raw = JSON.parse(fs.readFileSync(fixturePath, "utf8")) as unknown;
    const parsed = QaFixtureSchema.safeParse(raw);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
