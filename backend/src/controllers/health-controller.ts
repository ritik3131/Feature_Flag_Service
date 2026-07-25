import type { RequestHandler } from "express";
import type { Pool } from "pg";
import type { RedisClientType } from "redis";

export function healthController(pool: Pool, redis: RedisClientType): RequestHandler {
  return async (_request, response) => {
    try {
      await Promise.all([pool.query("SELECT 1"), redis.ping()]);
      response.json({ status: "ok" });
    } catch {
      response.status(503).json({ status: "unavailable" });
    }
  };
}
