import type { Response } from "express";

import type { FeatureFlag } from "../models/feature-flag.js";

export function toFlagResponse(flag: FeatureFlag) {
  return {
    key: flag.key,
    environment: flag.environment,
    enabled: flag.enabled,
    rollout_percentage: flag.rolloutPercentage,
    created_at: flag.createdAt.toISOString(),
    updated_at: flag.updatedAt.toISOString(),
  };
}

export function sendError(
  response: Response,
  requestId: string,
  status: number,
  code: string,
  message: string,
): void {
  response.status(status).json({ error: { code, message }, request_id: requestId });
}
