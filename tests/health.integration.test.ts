import request from "supertest";
import { describe, expect, it } from "vitest";

import { createApp } from "../src/http/create-app.js";

describe("health endpoints", () => {
  it("reports process liveness with a request ID", async () => {
    const app = createApp({
      checkReadiness: async () => true,
      jsonBodyLimit: "32kb"
    });

    const response = await request(app).get("/health/live");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
    expect(response.headers["x-request-id"]).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
    );
  });

  it("reports readiness when dependencies are available", async () => {
    const app = createApp({
      checkReadiness: async () => true,
      jsonBodyLimit: "32kb"
    });

    const response = await request(app).get("/health/ready");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ready" });
  });

  it("returns a safe correlated error when dependencies are unavailable", async () => {
    const app = createApp({
      checkReadiness: async () => false,
      jsonBodyLimit: "32kb"
    });

    const response = await request(app).get("/health/ready");

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      error: {
        code: "NOT_READY",
        message: "Service dependencies are unavailable."
      },
      request_id: response.headers["x-request-id"]
    });
  });
});

describe("HTTP errors", () => {
  it("returns a safe correlated error for an unknown route", async () => {
    const app = createApp({
      checkReadiness: async () => true,
      jsonBodyLimit: "32kb"
    });

    const response = await request(app).get("/missing");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: {
        code: "NOT_FOUND",
        message: "Route not found."
      },
      request_id: response.headers["x-request-id"]
    });
  });

  it("rejects an oversized JSON body with a safe error", async () => {
    const app = createApp({
      checkReadiness: async () => true,
      jsonBodyLimit: "100b"
    });

    const response = await request(app)
      .post("/missing")
      .send({ payload: "x".repeat(200) });

    expect(response.status).toBe(413);
    expect(response.body).toEqual({
      error: {
        code: "PAYLOAD_TOO_LARGE",
        message: "Request body is too large."
      },
      request_id: response.headers["x-request-id"]
    });
  });
});
