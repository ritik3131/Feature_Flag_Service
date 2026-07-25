# 04 — Enforce durable per-credential quotas

**What to build:** Every authenticated request consumes one token from its API Credential's durable shared bucket, allowing configured bursts while returning actionable, atomic denials when quota is exhausted.

**Blocked by:** 02 — Authenticate API Credentials; 03 — Create and retrieve Feature Flags.

**Status:** ready-for-agent

- [ ] The project implements its own token bucket without an off-the-shelf rate-limiting package.
- [ ] One Redis bucket is keyed by API Credential and shared across all protected routes.
- [ ] One atomic Lua operation uses Redis server time to refill, cap, consume, persist, and calculate retry timing.
- [ ] Bucket capacity and refill rate come from the authenticated API Credential record rather than global constants.
- [ ] An idle bucket expires only after enough time to become completely full, making recreation semantically equivalent to retained state.
- [ ] Allowed responses include `RateLimit-Limit` and `RateLimit-Remaining`.
- [ ] A depleted bucket returns `429 RATE_LIMIT_EXCEEDED` with rounded-up `Retry-After`, `RateLimit-Limit`, `RateLimit-Remaining`, and `RateLimit-Reset` headers.
- [ ] Redis commands use a 100-millisecond timeout with no inline request retry.
- [ ] Limiter unavailability returns `503 RATE_LIMITER_UNAVAILABLE` and prevents the protected route handler from running.
- [ ] Liveness and readiness endpoints remain exempt from API Credential quotas.
- [ ] Concurrent integration tests prove the bucket cannot be overspent and that different API Credentials remain isolated.
- [ ] An integration test proves bucket state survives application-process restart without resetting quota.
- [ ] Tests cover refill, burst capacity, one shared bucket across management routes, headers, retry timing, and fail-closed behavior.
