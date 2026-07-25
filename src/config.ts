import { z } from "zod";

const postgresUrl = z
  .string()
  .min(1)
  .refine(
    (value) =>
      value.startsWith("postgresql://") || value.startsWith("postgres://"),
    "Must be a Postgres connection URL."
  );

const redisUrl = z
  .string()
  .min(1)
  .refine(
    (value) => value.startsWith("redis://") || value.startsWith("rediss://"),
    "Must be a Redis connection URL."
  );

const configSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  HOST: z.string().min(1).default("0.0.0.0"),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3_000),
  DATABASE_URL: postgresUrl,
  REDIS_URL: redisUrl,
  READINESS_TIMEOUT_MS: z.coerce.number().int().positive().default(1_000),
  JSON_BODY_LIMIT: z
    .string()
    .regex(/^\d+(?:b|kb|mb)$/i, "Must be a byte-size value such as 32kb.")
    .default("32kb")
});

export interface AppConfig {
  databaseUrl: string;
  host: string;
  jsonBodyLimit: string;
  nodeEnv: "development" | "test" | "production";
  port: number;
  readinessTimeoutMs: number;
  redisUrl: string;
}

export function loadConfig(environment: NodeJS.ProcessEnv): AppConfig {
  const parsed = configSchema.parse(environment);

  return {
    databaseUrl: parsed.DATABASE_URL,
    host: parsed.HOST,
    jsonBodyLimit: parsed.JSON_BODY_LIMIT,
    nodeEnv: parsed.NODE_ENV,
    port: parsed.PORT,
    readinessTimeoutMs: parsed.READINESS_TIMEOUT_MS,
    redisUrl: parsed.REDIS_URL
  };
}
