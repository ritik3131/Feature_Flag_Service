# 05 — Browse Feature Flags

**What to build:** An authenticated feature owner can browse a bounded, deterministic page of Feature Flags and optionally restrict the result to one Environment.

**Blocked by:** 03 — Create and retrieve Feature Flags; 04 — Enforce durable per-credential quotas.

**Status:** ready-for-agent

- [ ] `GET /v1/flags` returns an `items` collection and pagination metadata.
- [ ] The optional `env` query parameter filters results to the exact Environment.
- [ ] Results are ordered deterministically by Environment and Flag Key.
- [ ] Pagination uses non-negative `offset`, defaults `limit` to 50, and caps `limit` at 100.
- [ ] The response reports `limit`, `offset`, and `has_more`.
- [ ] `has_more` is derived by fetching one additional record without issuing a total-count query.
- [ ] Invalid, duplicated, or unknown query parameters return the common validation error.
- [ ] The route requires authentication and consumes the caller's shared token bucket.
- [ ] HTTP integration tests cover empty results, multiple Environments, exact filtering, ordering, first and later pages, maximum limits, and invalid pagination.
