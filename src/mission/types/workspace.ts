import { z } from "zod";
import {
  VerificationGatesSchema,
  type VerificationGates,
} from "@/mission/types";

export const HOOK_BLOCK_MESSAGE =
  "✗ Blocked by OpenDesk: Complete verification at localhost:3000 before pushing to GitHub.";

export const WorkspaceActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("prepare") }),
  z.object({ action: z.literal("verify") }),
  z.object({
    action: z.literal("review"),
    answers: z.tuple([
      z.number().int().nonnegative(),
      z.number().int().nonnegative(),
    ]),
  }),
  z.object({ action: z.literal("push") }),
]);

export type WorkspaceAction = z.infer<typeof WorkspaceActionSchema>;

export const WorkspaceCheckSchema = z.object({
  id: z.string(),
  label: z.string(),
  status: z.enum(["passed", "failed", "pending"]),
  output: z.string(),
});

export type WorkspaceCheck = z.infer<typeof WorkspaceCheckSchema>;

export const WorkspaceMentorHintSchema = z.object({
  id: z.string(),
  gate: z.string(),
  title: z.string(),
  hint: z.string(),
  excerpt: z.string().optional(),
});

export type WorkspaceMentorHint = z.infer<typeof WorkspaceMentorHintSchema>;

export const WorkspaceQuestionSchema = z.object({
  id: z.string(),
  question: z.string(),
  options: z.array(z.string()).min(2),
});

export type WorkspaceQuestion = z.infer<typeof WorkspaceQuestionSchema>;

export const WorkspaceStateSchema = z.object({
  prepared: z.boolean(),
  path: z.string(),
  displayPath: z.string(),
  branch: z.string(),
  lockedTestFile: z.string(),
  hookInstalled: z.boolean(),
  hookBlockMessage: z.string(),
  diff: z.string(),
  changedFiles: z.array(z.string()),
  headCommit: z.string().optional(),
  approvedCommit: z.string().optional(),
  gates: VerificationGatesSchema,
  checks: z.array(WorkspaceCheckSchema),
  mentorHints: z.array(WorkspaceMentorHintSchema),
  questions: z.array(WorkspaceQuestionSchema),
  reviewFeedback: z.string().optional(),
  approved: z.boolean(),
  pushed: z.boolean(),
  compareUrl: z.string().optional(),
});

export interface WorkspaceState extends z.infer<typeof WorkspaceStateSchema> {
  gates: VerificationGates;
}
