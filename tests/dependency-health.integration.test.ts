import { GenericContainer, Wait, type StartedTestContainer } from "testcontainers";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createApp } from "../src/http/create-app.js";
import { createDependencies } from "../src/infrastructure/dependencies.js";

describe("dependency readiness", () => {
  let postgresContainer: StartedTestContainer;
  let redisContainer: StartedTestContainer;

  beforeAll(async () => {
    [postgresContainer, redisContainer] = await Promise.all([
      new GenericContainer("postgres:15-alpine")
        .withEnvironment({
          POSTGRES_DB: "feature_flags",
          POSTGRES_PASSWORD: "postgres",
          POSTGRES_USER: "postgres"
        })
        .withExposedPorts(5432)
        .withWaitStrategy(
          Wait.forLogMessage(
            /database system is ready to accept connections/,
            2
          )
        )
        .start(),
      new GenericContainer("redis:7.4-alpine")
        .withExposedPorts(6379)
        .withWaitStrategy(Wait.forLogMessage(/Ready to accept connections/))
        .start()
    ]);
  });

  afterAll(async () => {
    await Promise.all([
      postgresContainer?.stop(),
      redisContainer?.stop()
    ]);
  });

  it("reports ready through real Postgres and Redis dependencies", async () => {
    const databaseUrl =
      `postgresql://postgres:postgres@${postgresContainer.getHost()}:` +
      `${postgresContainer.getMappedPort(5432)}/feature_flags`;
    const redisUrl =
      `redis://${redisContainer.getHost()}:` +
      `${redisContainer.getMappedPort(6379)}`;
    const dependencies = createDependencies({
      databaseUrl,
      redisUrl,
      readinessTimeoutMs: 1_000
    });

    try {
      await dependencies.connect();
      const app = createApp({
        checkReadiness: dependencies.checkReadiness,
        jsonBodyLimit: "32kb"
      });

      const response = await request(app).get("/health/ready");

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ status: "ready" });
    } finally {
      await dependencies.close();
    }
  });
});
