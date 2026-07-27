import type { ErrorRequestHandler } from "express";

import { isHttpError } from "../utils/http-error.js";
import { sendError } from "../utils/responses.js";

export const errorHandler: ErrorRequestHandler = (error, request, response, _next) => {
  if (response.headersSent) return;
  if (isHttpError(error)) {
    sendError(response, request.requestId, error.status, error.code, error.message);
    return;
  }
  console.error(
  JSON.stringify({
    event: "unexpected_error",
    request_id: request.requestId,
    error_name: error instanceof Error ? error.name : "UnknownError",
    error_message: error instanceof Error ? error.message : "Unknown error",
    error_stack: error instanceof Error ? error.stack : undefined,
  }),
);
  sendError(response, request.requestId, 500, "INTERNAL_ERROR", "An unexpected error occurred.");
};
