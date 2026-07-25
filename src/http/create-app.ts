import { randomUUID } from "node:crypto";

import express, { type ErrorRequestHandler, type Express } from "express";

import { sendError } from "./send-error.js";

export interface CreateAppOptions {
  checkReadiness: () => Promise<boolean>;
  jsonBodyLimit: string;
}

export function createApp(options: CreateAppOptions): Express {
  const app = express();

  app.use((request, response, next) => {
    const requestId = randomUUID();
    request.requestId = requestId;
    response.setHeader("X-Request-Id", requestId);
    next();
  });

  app.use(express.json({ limit: options.jsonBodyLimit }));

  app.get("/health/live", (_request, response) => {
    response.status(200).json({ status: "ok" });
  });

  app.get("/health/ready", async (request, response) => {
    const ready = await options.checkReadiness();

    if (ready) {
      response.status(200).json({ status: "ready" });
      return;
    }

    sendError(
      request,
      response,
      503,
      "NOT_READY",
      "Service dependencies are unavailable.",
    );
  });

  app.use((request, response) => {
    sendError(request, response, 404, "NOT_FOUND", "Route not found.");
  });

  const errorHandler: ErrorRequestHandler = (
    error: unknown,
    request,
    response,
    next,
  ) => {
    if (response.headersSent) {
      next(error);
      return;
    }

    const errorType =
      typeof error === "object" && error !== null && "type" in error
        ? error.type
        : undefined;

    if (errorType === "entity.too.large") {
      sendError(
        request,
        response,
        413,
        "PAYLOAD_TOO_LARGE",
        "Request body is too large.",
      );
      return;
    }

    sendError(
      request,
      response,
      500,
      "INTERNAL_ERROR",
      "An unexpected error occurred.",
    );
  };
  app.use(errorHandler);

  return app;
}
