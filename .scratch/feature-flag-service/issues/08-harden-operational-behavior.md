# 08 — Harden operational behavior

**What to build:** A system operator can trace completed requests without exposing sensitive data, rely on accurate health state, and deploy or stop the finished service without abruptly dropping in-flight work.

**Blocked by:** 05 — Browse Feature Flags; 06 — Evaluate deterministic Rollout Cohorts; 07 — Update and delete Feature Flags.

**Status:** ready-for-agent

- [ ] The protected middleware order is request ID and completion logging, authentication, token-bucket limiting, JSON parsing, route handling, and centralized error mapping.
- [ ] The project uses its own Express request-logging middleware rather than a prebuilt request-logging middleware.
- [ ] Exactly one structured completion event records request ID, method, matched route template, status code, duration, and authenticated public API Credential ID.
- [ ] Logs never contain raw URLs, query strings, bodies, API secrets, or Evaluation Subjects.
- [ ] Unexpected failures emit an internal error event with request ID and stack trace while returning only the generic public error envelope.
- [ ] Liveness continues to represent process state, while readiness becomes false whenever Postgres or Redis cannot satisfy bounded probes.
- [ ] `SIGTERM` and `SIGINT` immediately fail readiness, stop new connections, allow up to ten seconds for in-flight work, and close Prisma and Redis clients before exit.
- [ ] Automated log-capture tests verify required fields, one completion event, correlation, and redaction across authentication, CRUD, evaluation, rate-limit, and internal-error responses.
- [ ] Lifecycle tests verify dependency-aware readiness, signal handling, connection draining, dependency closure, and the ten-second maximum shutdown window.
- [ ] The complete migration history applies successfully to an empty Postgres database and enforces the accepted constraints and timestamp behavior.
