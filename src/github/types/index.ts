import { z } from "zod";

export const GitHubIssueSchema = z.object({
  number: z.number().int().positive(),
  title: z.string(),
  url: z.string().url(),
  labels: z.array(z.string()),
  summary: z.string(),
  updatedAt: z.string(),
});

export type GitHubIssue = z.infer<typeof GitHubIssueSchema>;

export const GitHubRepoSnapshotSchema = z.object({
  owner: z.string(),
  name: z.string(),
  fullName: z.string(),
  url: z.string().url(),
  description: z.string(),
  defaultBranch: z.string(),
  language: z.string(),
  stars: z.string(),
  topLevelDirs: z.array(z.string()),
  workflowFiles: z.array(z.string()),
  contributingExcerpt: z.string().optional(),
  openIssues: z.array(GitHubIssueSchema),
  source: z.enum(["live_github", "curated_fallback"]),
});

export type GitHubRepoSnapshot = z.infer<typeof GitHubRepoSnapshotSchema>;
