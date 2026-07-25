# 07 — Update and delete Feature Flags

**What to build:** An authenticated feature owner can change only a Feature Flag's mutable exposure controls or delete it, with cache invalidation that normally propagates immediately and remains explicitly bounded when it races or fails.

**Blocked by:** 03 — Create and retrieve Feature Flags; 04 — Enforce durable per-credential quotas; 06 — Evaluate deterministic Rollout Cohorts.

**Status:** ready-for-agent

- [ ] `PATCH /v1/flags/:key` requires `env` and accepts only `enabled`, `rollout_percentage`, or both.
- [ ] An empty patch, unknown field, immutable identity field, wrong type, or out-of-range percentage returns the common validation error.
- [ ] A successful patch returns `200 OK` and the complete updated Feature Flag.
- [ ] Updates use last-write-wins while changing only the fields supplied by that request.
- [ ] Database-managed `updated_at` changes after a successful patch while `created_at` remains unchanged.
- [ ] `DELETE /v1/flags/:key` requires `env`, returns `204 No Content` for an existing Feature Flag, and returns `404 FLAG_NOT_FOUND` when absent.
- [ ] Postgres commits before the corresponding Redis Feature Flag cache entry is invalidated.
- [ ] Normal invalidation makes subsequent evaluations observe the new or deleted state immediately.
- [ ] Tests demonstrate and document that failed or racing invalidation may remain stale only until the accepted cache TTL expires.
- [ ] Patch and delete require authentication and consume the API Credential's shared token bucket.
- [ ] HTTP integration tests cover partial updates, immutable identity, last-write-wins behavior, repeated deletion, timestamps, cache invalidation, and eventual consistency.
