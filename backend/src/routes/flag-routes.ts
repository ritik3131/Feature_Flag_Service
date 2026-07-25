import { Router, json } from "express";

import type { createFlagController } from "../controllers/flag-controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { rateLimit } from "../middleware/rate-limit.js";
import type { Config } from "../config.js";
import type { createRateLimitService } from "../services/rate-limit-service.js";

export function createFlagRouter(options: {
  config: Config;
  controller: ReturnType<typeof createFlagController>;
  rateLimiter: ReturnType<typeof createRateLimitService>;
}) {
  const router = Router();
  router.use(authenticate(options.config), rateLimit(options.rateLimiter));
  router.post("/", json({ limit: "32kb" }), options.controller.create);
  router.get("/", options.controller.list);
  router.get("/:key", options.controller.get);
  router.patch("/:key", json({ limit: "32kb" }), options.controller.update);
  router.delete("/:key", options.controller.remove);
  return router;
}
