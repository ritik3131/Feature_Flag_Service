# 09 — Package, document, and deploy the service

**What to build:** An evaluator can clone the repository, run the complete service locally, understand its trade-offs, and exercise the same implementation at a publicly reachable zero-cost deployment.

**Blocked by:** 08 — Harden operational behavior.

**Status:** ready-for-agent

- [ ] The production container runs `prisma migrate deploy` before Express and never becomes ready when migrations fail.
- [ ] Docker Compose provides a documented one-command local workflow for the application, Postgres, and Redis-compatible storage.
- [ ] Deployment configuration supports a Render Free web process, Neon Free Postgres, and persistent Upstash Redis Free placed in nearby regions.
- [ ] All secrets and connection URLs are supplied through deployment configuration and remain absent from repository history and logs.
- [ ] A load-test script drives concurrent evaluation traffic and reports throughput, latency, stable decisions, allowed requests, and controlled `429` responses.
- [ ] Local load verification demonstrates atomic quota enforcement and clearly distinguishes measured local capacity from free hosted-tier limits.
- [ ] The hosted service passes smoke tests for liveness, readiness, authentication, one complete Feature Flag CRUD lifecycle, deterministic evaluation, and rate-limit headers.
- [ ] The README documents prerequisites, local setup, migrations, configuration variables, credential provisioning, representative curl requests, testing, and deployment.
- [ ] The README explains composite Feature Flag identity, deterministic Rollout Cohorts, Postgres and Redis responsibilities, eventual cache consistency, fail-closed limiting, and middleware order.
- [ ] The README discloses Render and Neon cold starts, Upstash command limits and lack of paid replication, startup-time migrations, and other accepted free-tier constraints.
- [ ] The README lists the agreed future improvements and distinguishes them from delivered behavior.
- [ ] The implementation is pushed to a public or invite-shared GitHub/GitLab repository, and the README contains the working live base URL.
