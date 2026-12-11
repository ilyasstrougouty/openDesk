import { z } from "zod";

export const CodebaseNodeSchema = z.object({
  id: z.string(),
  path: z.string(),
  label: z.string(),
  summary: z.string(),
  inRoleTerritory: z.boolean(),
});

export type CodebaseNode = z.infer<typeof CodebaseNodeSchema>;

export const SectionDeepDiveFileSchema = z.object({
  path: z.string(),
  roleInIssue: z.string(),
  changeHint: z.string(),
});

export type SectionDeepDiveFile = z.infer<typeof SectionDeepDiveFileSchema>;

export const ScopedIssueCardSchema = z.object({
  id: z.string(),
  issueNumber: z.number().int().positive(),
  roleMatch: z.boolean().default(false),
  title: z.string(),
  issueUrl: z.string().url(),
  difficulty: z.enum(["Easy", "Medium", "Hard"]),
  labels: z.array(z.string()),
  plainEnglishSummary: z.string(),
  blastRadiusFiles: z.array(z.string()),
  highlightedDirPaths: z.array(z.string()),
  deepDiveSummary: z.string(),
  deepDiveFiles: z.array(SectionDeepDiveFileSchema),
  suggestedTestCommand: z.string(),
});

export type ScopedIssueCard = z.infer<typeof ScopedIssueCardSchema>;

export const DeskReconSchema = z.object({
  deskId: z.string(),
  repoFullName: z.string(),
  repoUrl: z.string().url(),
  roleTitle: z.string(),
  source: z.enum(["live_github", "curated_fallback", "codex_scout"]),
  scannedAt: z.string(),
  orientationSummary: z.string(),
  houseRules: z.array(z.string()),
  codebaseMap: z.array(CodebaseNodeSchema),
  issues: z.array(ScopedIssueCardSchema),
});

export type DeskRecon = z.infer<typeof DeskReconSchema>;

export const DeskReconResponseSchema = z.object({ recon: DeskReconSchema });
export type DeskReconResponse = z.infer<typeof DeskReconResponseSchema>;
