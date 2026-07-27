import { z } from "zod";

const schema = z.object({
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),
  API_KEYS: z.string().min(1),
  ROLLOUT_SECRET: z.string().min(16),
  RATE_LIMIT_CAPACITY: z.coerce.number().int().positive().default(100),
  RATE_LIMIT_REFILL_PER_SECOND: z.coerce.number().positive().default(50)
});

export type Config = {
  apiKeys: Set<string>;
  databaseUrl: string;
  port: number;
  rateLimitCapacity: number;
  rateLimitRefillPerSecond: number;
  redisUrl: string;
  rolloutSecret: string;
};

export function loadConfig(environment: NodeJS.ProcessEnv): Config {
  const value = schema.parse(environment);
  const apiKeys = new Set(value.API_KEYS.split(",").filter(Boolean));
  if (apiKeys.size === 0) throw new Error("At least one API key is required.");

  return {
    apiKeys,
    databaseUrl: value.DATABASE_URL,
    port: value.PORT,
    rateLimitCapacity: value.RATE_LIMIT_CAPACITY,
    rateLimitRefillPerSecond: value.RATE_LIMIT_REFILL_PER_SECOND,
    redisUrl: value.REDIS_URL,
    rolloutSecret: value.ROLLOUT_SECRET
  };
}
