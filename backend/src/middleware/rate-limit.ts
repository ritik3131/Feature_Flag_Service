import type { RequestHandler } from "express";

import type { createRateLimitService } from "../services/rate-limit-service.js";
import { sendError } from "../utils/responses.js";

export function rateLimit(service: ReturnType<typeof createRateLimitService>): RequestHandler {
  return async (request, response, next) => {
    try {
      const decision = await service.consume(request.apiKey!);
      response.setHeader("RateLimit-Limit", String(service.limit));
      response.setHeader("RateLimit-Remaining", String(decision.remaining));
      if (!decision.allowed) {
        response.setHeader("Retry-After", String(decision.retryAfterSeconds));
        sendError(response, request.requestId, 429, "RATE_LIMIT_EXCEEDED", "Rate limit exceeded.");
        return;
      }
      next();
    } catch {
      sendError(response, request.requestId, 503, "RATE_LIMITER_UNAVAILABLE", "Rate limiter is unavailable.");
    }
  };
}
