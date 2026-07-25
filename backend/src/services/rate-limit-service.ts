import { createHash } from "node:crypto";

import type { RedisClientType } from "redis";

const consumeTokenScript = `
local key = KEYS[1]
local capacity = tonumber(ARGV[1])
local refill = tonumber(ARGV[2])
local time = redis.call('TIME')
local now = tonumber(time[1]) + tonumber(time[2]) / 1000000
local stored = redis.call('HMGET', key, 'tokens', 'updated_at')
local tokens = tonumber(stored[1]) or capacity
local updatedAt = tonumber(stored[2]) or now
tokens = math.min(capacity, tokens + math.max(0, now - updatedAt) * refill)
local allowed = 0
if tokens >= 1 then tokens = tokens - 1; allowed = 1 end
local retryAfter = 0
if allowed == 0 then retryAfter = math.ceil((1 - tokens) / refill) end
redis.call('HMSET', key, 'tokens', tokens, 'updated_at', now)
redis.call('EXPIRE', key, math.max(1, math.ceil((capacity / refill) * 2)))
return { allowed, math.floor(tokens), retryAfter }
`;

export type RateLimitDecision = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

export function createRateLimitService(
  redis: RedisClientType,
  capacity: number,
  refillPerSecond: number,
) {
  async function consume(apiKey: string): Promise<RateLimitDecision> {
    const fingerprint = createHash("sha256").update(apiKey).digest("hex");
    const result = (await redis.eval(consumeTokenScript, {
      keys: [`rate-limit:${fingerprint}`],
      arguments: [String(capacity), String(refillPerSecond)],
    })) as [number, number, number];
    return {
      allowed: result[0] === 1,
      remaining: result[1],
      retryAfterSeconds: result[2],
    };
  }

  return { consume, limit: capacity };
}
