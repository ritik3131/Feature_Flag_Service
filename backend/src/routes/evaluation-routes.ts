import { Router } from "express";

import type { Config } from "../config.js";
import type { createFlagController } from "../controllers/flag-controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { rateLimit } from "../middleware/rate-limit.js";
import type { createRateLimitService } from "../services/rate-limit-service.js";

export function createEvaluationRouter(options: {
  config: Config;
  controller: ReturnType<typeof createFlagController>;
  rateLimiter: ReturnType<typeof createRateLimitService>;
}) {
  const router = Router();
  router.use(authenticate(options.config), rateLimit(options.rateLimiter));
  router.get("/:key", options.controller.evaluate);
  return router;
}
