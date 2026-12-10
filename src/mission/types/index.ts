import { z } from "zod";

export const PipelineStageSchema = z.enum(["red", "green", "verified"]);
export type PipelineStage = z.infer<typeof PipelineStageSchema>;

export const MissionSchema = z.object({
  id: z.string(),
  deskId: z.string(),
  repoFullName: z.string(),
  roleTitle: z.string(),
  issueNumber: z.number().int().positive(),
  title: z.string(),
  difficulty: z.enum(["Easy", "Medium", "Hard"]),
  blastRadiusFiles: z.array(z.string()),
  stage: PipelineStageSchema,
  checksPassed: z.number().int().min(0),
  checksTotal: z.number().int().positive(),
  status: z.enum(["in_progress", "completed", "available"]),
  updatedAt: z.string(),
});

export type Mission = z.infer<typeof MissionSchema>;

export const VerificationCheckSchema = z.object({
  id: z.string(),
  label: z.string(),
  command: z.string(),
  status: z.enum(["pending", "running", "passed", "failed"]),
  durationMs: z.number().int().min(0),
  output: z.string(),
});

export type VerificationCheck = z.infer<typeof VerificationCheckSchema>;

export const CiAttemptSchema = z.object({
  attemptNumber: z.number().int().positive(),
  summary: z.string(),
  status: z.enum(["failed", "passed"]),
  failedCheckLabel: z.string().optional(),
  stderrExcerpt: z.string().optional(),
  diffPatch: z.string(),
  checks: z.array(VerificationCheckSchema),
});

export type CiAttempt = z.infer<typeof CiAttemptSchema>;

export const ComprehensionQuestionSchema = z.object({
  id: z.string(),
  question: z.string(),
  options: z.array(z.string()).min(2),
  correctIndex: z.number().int().min(0),
  explanation: z.string(),
});

export type ComprehensionQuestion = z.infer<typeof ComprehensionQuestionSchema>;

export const VerificationGatesSchema = z.object({
  linterPassed: z.boolean(),
  existingTestsPassed: z.boolean(),
  acceptanceTestPassed: z.boolean(),
  diffHygienePassed: z.boolean(),
  lockedTestUntouched: z.boolean(),
  comprehensionPassed: z.boolean(),
});

export type VerificationGates = z.infer<typeof VerificationGatesSchema>;

export const VerificationReceiptSchema = z.object({
  branchName: z.string(),
  commitMessage: z.string(),
  filesChanged: z.array(z.string()),
  commandsPassed: z.array(z.string()),
  prTitle: z.string(),
  prBodyMarkdown: z.string(),
  prUrl: z.string().url().optional(),
  exportedAt: z.string().optional(),
});

export type VerificationReceipt = z.infer<typeof VerificationReceiptSchema>;

export const GreenModeSchema = z.enum(["supervised", "guided"]);
export type GreenMode = z.infer<typeof GreenModeSchema>;

export const HarnessRuntimeInfoSchema = z.object({
  codexAvailable: z.boolean(),
  liveCodexEnabled: z.boolean(),
  githubTokenConfigured: z.boolean(),
  mode: z.enum(["live", "simulation"]),
  sandboxRoot: z.string(),
});

export type HarnessRuntimeInfo = z.infer<typeof HarnessRuntimeInfoSchema>;

export const MissionWorkbenchSessionSchema = z.object({
  id: z.string(),
  deskId: z.string(),
  repoFullName: z.string(),
  repoUrl: z.string().url(),
  roleTitle: z.string(),
  issueNumber: z.number().int().positive(),
  issueTitle: z.string(),
  issueUrl: z.string().url(),
  stage: PipelineStageSchema,
  greenMode: GreenModeSchema.default("supervised"),
  guidedPatchDraft: z.string().default(""),
  runtimeMode: z.enum(["live", "simulation"]).default("simulation"),
  reproConfirmed: z.boolean(),
  lockedTestFile: z.string(),
  redTestPatch: z.string(),
  redTestOutput: z.string(),
  redExplanation: z.string(),
  greenAttempts: z.array(CiAttemptSchema),
  gates: VerificationGatesSchema,
  comprehensionQuestions: z.array(ComprehensionQuestionSchema),
  comprehensionAnswers: z.record(z.string(), z.number().int().min(0)),
  receipt: VerificationReceiptSchema,
  prStatus: z.enum(["locked", "unlocked", "exported"]),
  updatedAt: z.string(),
});

export type MissionWorkbenchSession = z.infer<
  typeof MissionWorkbenchSessionSchema
>;

export const StartWorkbenchInputSchema = z.object({
  deskId: z.string().min(1),
  repoFullName: z.string().min(3),
  repoUrl: z.string().url(),
  roleTitle: z.string().min(2),
  issueNumber: z.number().int().positive(),
  issueTitle: z.string().min(3),
  issueUrl: z.string().url(),
  blastRadiusFiles: z.array(z.string()).default([]),
  suggestedTestCommand: z.string().default("npm test"),
});

export type StartWorkbenchInput = z.infer<typeof StartWorkbenchInputSchema>;

export const WorkbenchActionInputSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("confirm_repro") }),
  z.object({ action: z.literal("run_green_loop") }),
  z.object({
    action: z.literal("set_green_mode"),
    mode: GreenModeSchema,
  }),
  z.object({
    action: z.literal("submit_guided_patch"),
    patch: z.string().min(10, "Patch must include at least one concrete code edit."),
  }),
  z.object({
    action: z.literal("answer_comprehension"),
    questionId: z.string().min(1),
    optionIndex: z.number().int().min(0),
  }),
  z.object({ action: z.literal("export_pr") }),
]);

export type WorkbenchActionInput = z.infer<typeof WorkbenchActionInputSchema>;
