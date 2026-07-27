import "dotenv/config";

import { createClient } from "redis";
import { Pool } from "pg";

import { createApp } from "./app.js";
import { loadConfig } from "./config.js";

async function main() {
  const config = loadConfig(process.env);
  const pool = new Pool({ connectionString: config.databaseUrl });
  const redis = createClient({ url: config.redisUrl });
  await redis.connect();
  await pool.query("SELECT 1");

  const server = createApp({ config, pool, redis }).listen(config.port, () => {
    console.log(`Feature Flag Service listening on port ${config.port}`);
  });

  const shutdown = async () => {
    server.close();
    await Promise.allSettled([pool.end(), redis.quit()]);
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

main().catch((error) => {
  console.error("Startup failed", error);
  process.exit(1);
});
