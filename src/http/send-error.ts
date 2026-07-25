import type { Request, Response } from "express";

export function sendError(
  request: Request,
  response: Response,
  status: number,
  code: string,
  message: string
): void {
  response.status(status).json({
    error: {
      code,
      message
    },
    request_id: request.requestId
  });
}
