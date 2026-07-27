import express from "express";
import type { Pool } from "pg";
import type { RedisClientType } from "redis";

import type { Config } from "./config.js";
import { createFlagController } from "./controllers/flag-controller.js";
import { healthController } from "./controllers/health-controller.js";
import { errorHandler } from "./middleware/error-handler.js";
import { requestContext } from "./middleware/request-context.js";
import { requestLogger } from "./middleware/request-logger.js";
import { createFlagRepository } from "./repositories/flag-repository.js";
import { createEvaluationRouter } from "./routes/evaluation-routes.js";
import { createFlagRouter } from "./routes/flag-routes.js";
import { createFlagService } from "./services/flag-service.js";
import { createRateLimitService } from "./services/rate-limit-service.js";
import { sendError } from "./utils/responses.js";

export function createApp(options: {
  config: Config;
  pool: Pool;
  redis: RedisClientType;
}) {
  const app = express();
  const repository = createFlagRepository(options.pool);
  const flags = createFlagService(repository, options.config.rolloutSecret);
  const controller = createFlagController(flags);
  const rateLimiter = createRateLimitService(
    options.redis,
    options.config.rateLimitCapacity,
    options.config.rateLimitRefillPerSecond,
  );

  app.use(requestContext, requestLogger);
  app.get("/health", healthController(options.pool, options.redis));
  app.use(
    "/flags",
    createFlagRouter({ config: options.config, controller, rateLimiter }),
  );
  app.use(
    "/evaluate",
    createEvaluationRouter({ config: options.config, controller, rateLimiter }),
  );
  app.use((request, response) =>
    sendError(
      response,
      request.requestId,
      404,
      "NOT_FOUND",
      "Route not found.",
    ),
  );
  app.use(errorHandler);
  return app;
}
