import { z } from "zod";

export const RoleAccentSchema = z.enum(["teal", "amber", "emerald", "sky"]);
export type RoleAccent = z.infer<typeof RoleAccentSchema>;

export const DiscoveredRoleSchema = z.object({
  id: z.string(),
  title: z.string(),
  slug: z.string(),
  accent: RoleAccentSchema,
  territoryPaths: z.array(z.string()),
  issueCount: z.number().int().min(0).optional(),
  summary: z.string(),
});

export type DiscoveredRole = z.infer<typeof DiscoveredRoleSchema>;

export const CuratedRepoSchema = z.object({
  scanSource: z.enum(["curated", "github"]).optional(),
  id: z.string(),
  owner: z.string(),
  name: z.string(),
  fullName: z.string(),
  url: z.string().url(),
  description: z.string(),
  language: z.string(),
  stars: z.string(),
  orientationSummary: z.string(),
  houseRules: z.array(z.string()),
  roles: z.array(DiscoveredRoleSchema),
});

export type CuratedRepo = z.infer<typeof CuratedRepoSchema>;

export const DeskSchema = z.object({
  id: z.string(),
  repoFullName: z.string(),
  repoUrl: z.string().url(),
  roleTitle: z.string(),
  roleSlug: z.string(),
  accent: RoleAccentSchema,
  status: z.enum(["active", "ready"]),
  verifiedPrCount: z.number().int().min(0),
  completedMissions: z.number().int().min(0),
  totalMissions: z.number().int().min(0),
  orientationSummary: z.string(),
  territoryPaths: z.array(z.string()),
  houseRules: z.array(z.string()),
  enrolledAt: z.string(),
});

export type Desk = z.infer<typeof DeskSchema>;

export const RepoScanRequestSchema = z.object({
  repoInput: z
    .string()
    .trim()
    .min(3, "Enter a GitHub repository URL or owner/repo."),
});

export type RepoScanRequest = z.infer<typeof RepoScanRequestSchema>;

export const EnrollDeskInputSchema = z.object({
  repoFullName: z.string().min(3),
  repoUrl: z.string().url(),
  roleTitle: z.string().min(2),
  roleSlug: z.string().min(2),
  accent: RoleAccentSchema,
  orientationSummary: z.string(),
  territoryPaths: z.array(z.string()),
  houseRules: z.array(z.string()),
});

export type EnrollDeskInput = z.infer<typeof EnrollDeskInputSchema>;
