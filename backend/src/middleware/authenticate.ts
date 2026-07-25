import type { RequestHandler } from "express";

import type { Config } from "../config.js";
import { sendError } from "../utils/responses.js";

export function authenticate(config: Config): RequestHandler {
  return (request, response, next) => {
    const apiKey = request.header("X-API-Key");
    if (apiKey === undefined || !config.apiKeys.has(apiKey)) {
      sendError(response, request.requestId, 401, "UNAUTHORIZED", "Authentication failed.");
      return;
    }
    request.apiKey = apiKey;
    next();
  };
}
