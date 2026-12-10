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
