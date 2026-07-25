import { PrismaPg } from "@prisma/adapter-pg";
import { createClient } from "redis";

import { PrismaClient } from "../generated/prisma/client.js";

export interface DependencyOptions {
  databaseUrl: string;
  redisUrl: string;
  readinessTimeoutMs: number;
}

export interface Dependencies {
  checkReadiness: () => Promise<boolean>;
  close: () => Promise<void>;
  connect: () => Promise<void>;
}

async function settlesBefore<T>(
  operation: Promise<T>,
  timeoutMs: number,
): Promise<T> {
  let timeout: NodeJS.Timeout | undefined;

  try {
    return await Promise.race([
      operation,
      new Promise<never>((_resolve, reject) => {
        timeout = setTimeout(
          () => reject(new Error("Dependency probe timed out.")),
          timeoutMs,
        );
      }),
    ]);
  } finally {
    if (timeout !== undefined) {
      clearTimeout(timeout);
    }
  }
}

export function createDependencies(options: DependencyOptions): Dependencies {
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: options.databaseUrl }),
  });
  const redis = createClient({ url: options.redisUrl });

  redis.on("error", () => {
    // Readiness reports dependency failure without leaking connection details.
  });

  return {
    async connect() {
      await Promise.all([prisma.$connect(), redis.connect()]);
    },

    async checkReadiness() {
      try {
        await Promise.all([
          settlesBefore(prisma.$queryRaw`SELECT 1`, options.readinessTimeoutMs),
          settlesBefore(redis.ping(), options.readinessTimeoutMs),
        ]);
        return true;
      } catch {
        return false;
      }
    },

    async close() {
      await Promise.allSettled([
        prisma.$disconnect(),
        redis.isOpen ? redis.quit() : Promise.resolve(),
      ]);
    },
  };
}
