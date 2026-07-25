import type { RequestHandler } from "express";

export const requestLogger: RequestHandler = (request, response, next) => {
  const startedAt = process.hrtime.bigint();
  response.on("finish", () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
    console.log(JSON.stringify({
      event: "request_completed",
      request_id: request.requestId,
      method: request.method,
      route: request.route?.path ?? "unmatched",
      status: response.statusCode,
      duration_ms: Math.round(durationMs * 100) / 100,
    }));
  });
  next();
};
