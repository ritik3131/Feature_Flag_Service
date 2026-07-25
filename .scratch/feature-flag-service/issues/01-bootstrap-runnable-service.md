# 01 — Bootstrap a runnable Feature Flag Service

**What to build:** A developer can start the service and its local dependencies, verify whether the process and dependencies are healthy, and run an integration-test harness against the assembled Express application.

**Blocked by:** None — can start immediately.

**Status:** resolved

- [x] The project uses Node.js 24 LTS, TypeScript, Express, npm, strict compiler settings, and a committed lockfile.
- [x] Deployment configuration is validated at startup and invalid or missing values prevent the process from becoming ready.
- [x] Docker Compose starts the application, Postgres, and Redis-compatible storage with dependency health checks.
- [x] A multi-stage application image runs as a non-root user and exposes the configured HTTP port.
- [x] Prisma connects to Postgres and provides a versioned migration baseline; the Redis client connects using deployment configuration.
- [x] `GET /health/live` reports process liveness without authentication.
- [x] `GET /health/ready` reports readiness only when both Postgres and Redis respond within bounded timeouts.
- [x] Health responses reveal no connection strings, credentials, or infrastructure details.
- [x] Every response has a request ID, and failures use the common structured error envelope with a safe message and request ID.
- [x] JSON parsing enforces a conservative body-size limit.
- [x] Automated tests exercise the assembled Express application with disposable Postgres and Redis-compatible instances.

## Answer

Implemented the Node.js 24, TypeScript, Express, Prisma, Postgres, and Redis bootstrap with validated configuration, a multi-stage non-root container, Docker Compose health checks, correlated error envelopes, bounded JSON parsing, and unauthenticated liveness/readiness endpoints.

Verification completed with six passing HTTP tests, including disposable real Postgres and Redis containers; successful typecheck and production build; a healthy three-service Compose stack; live `200` responses from both health endpoints; and successful application of migration `0001_baseline`.

The user will create the Git commit. A Git-diff two-axis code review was not run because no baseline commit exists yet.
