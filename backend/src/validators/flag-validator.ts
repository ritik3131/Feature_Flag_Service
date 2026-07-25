import { z } from "zod";

const identifier = z.string().min(1).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const environmentSchema = z.string().min(1).max(50).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const rolloutPercentage = z.number().int().min(0).max(100);

export const createFlagSchema = z.object({
  key: identifier,
  environment: environmentSchema,
  enabled: z.boolean(),
  rollout_percentage: rolloutPercentage,
}).strict();

export const updateFlagSchema = z.object({
  enabled: z.boolean().optional(),
  rollout_percentage: rolloutPercentage.optional(),
}).strict().refine(
  (value) => value.enabled !== undefined || value.rollout_percentage !== undefined,
  "Provide enabled or rollout_percentage.",
);

export const keySchema = identifier;
export const subjectSchema = z.string().min(1).max(128);
