# 06 — Evaluate deterministic Rollout Cohorts

**What to build:** An authenticated API Client can obtain a stable, minimal Evaluation Decision for an Evaluation Subject while hot Feature Flag reads are served through a bounded, eventually consistent Redis cache.

**Blocked by:** 03 — Create and retrieve Feature Flags; 04 — Enforce durable per-credential quotas.

**Status:** ready-for-agent

- [ ] `GET /v1/evaluate/:key` requires the `env` query parameter and `X-Evaluation-Subject` header.
- [ ] Evaluation Subjects are treated as opaque, case-sensitive values from one through 128 characters.
- [ ] The service never stores, echoes, or logs an Evaluation Subject.
- [ ] Rollout Cohorts use the exact HMAC-SHA-256 algorithm and stable rollout secret established by ADR-0002.
- [ ] Fixed test vectors lock the digest-to-bucket mapping against accidental future cohort reshuffling.
- [ ] Disabled Feature Flags always evaluate off, while enabled flags use the accepted zero-through-one-hundred Rollout Percentage boundaries.
- [ ] Tests prove stable decisions, nested cohorts as percentage increases, and independent cohorts across Flag Keys and Environments.
- [ ] A successful response contains only Flag Key, Environment, and the final boolean decision.
- [ ] A missing Feature Flag returns `404 FLAG_NOT_FOUND` without an `enabled` field.
- [ ] Postgres remains the Feature Flag source of truth and Redis provides read-through evaluation caching.
- [ ] Existing Feature Flags use a 30-second TTL with jitter, while missing-flag sentinels use a five-second TTL.
- [ ] A cache read failure may fall back to Postgres only after the authoritative limiter has allowed the request.
- [ ] HTTP integration tests cover authentication, quota consumption, input validation, cache hits and misses, missing sentinels, response privacy, and evaluation semantics.
