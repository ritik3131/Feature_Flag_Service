import "dotenv/config";

import { loadConfig } from "./config.js";
import { createApp } from "./http/create-app.js";
import { createDependencies } from "./infrastructure/dependencies.js";

async function main(): Promise<void> {
  let config;

  try {
    config = loadConfig(process.env);
  } catch {
    console.error("Application configuration is invalid.");
    process.exitCode = 1;
    return;
  }

  const dependencies = createDependencies({
    databaseUrl: config.databaseUrl,
    redisUrl: config.redisUrl,
    readinessTimeoutMs: config.readinessTimeoutMs,
  });

  try {
    await dependencies.connect();

    const app = createApp({
      checkReadiness: dependencies.checkReadiness,
      jsonBodyLimit: config.jsonBodyLimit,
    });

    app.listen(config.port, config.host, () => {
      console.log(
        JSON.stringify({
          event: "server_started",
          host: config.host,
          port: config.port,
        }),
      );
    });
  } catch {
    console.error("Application dependencies are unavailable.");
    await dependencies.close();
    process.exitCode = 1;
  }
}

void main();
