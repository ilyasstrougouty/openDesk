import { z } from "zod";

export const ActivityDaySchema = z.object({
  date: z.string(),
  count: z.number().int().min(0),
  level: z.union([
    z.literal(0),
    z.literal(1),
    z.literal(2),
    z.literal(3),
    z.literal(4),
  ]),
  roleTitle: z.string().optional(),
  prSummary: z.string().optional(),
  checksSummary: z.string().optional(),
});

export type ActivityDay = z.infer<typeof ActivityDaySchema>;

export const UserProfileSchema = z.object({
  handle: z.string(),
  displayName: z.string(),
  tagline: z.string(),
  verifiedPrCount: z.number().int().min(0),
  streakDays: z.number().int().min(0),
  heatmap: z.array(ActivityDaySchema),
});

export type UserProfile = z.infer<typeof UserProfileSchema>;
