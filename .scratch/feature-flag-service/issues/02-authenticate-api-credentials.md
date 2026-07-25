# 02 — Authenticate API Credentials

**What to build:** An API Client can use a securely provisioned API Credential to access protected routes, while invalid credentials receive one indistinguishable failure and valid credential metadata is accelerated by a disposable Redis cache.

**Blocked by:** 01 — Bootstrap a runnable Feature Flag Service.

**Status:** ready-for-agent

- [ ] Postgres stores each API Credential's public ID, SHA-256 secret hash, owner metadata, active state, bucket capacity, refill rate, and database-managed timestamps.
- [ ] Database constraints require valid public IDs and positive bucket capacity and refill-rate values.
- [ ] Provisioning tooling generates a credential containing a public ID and 256-bit random secret, displays the complete credential only once, and stores no usable plaintext secret.
- [ ] A seeded demonstration credential has capacity 200 and refill rate 100 tokens per second.
- [ ] Protected requests authenticate through `X-API-Key` using the accepted credential format and a timing-safe secret-hash comparison.
- [ ] Missing, malformed, unknown, incorrect, and inactive credentials all return the same `401 UNAUTHORIZED` response.
- [ ] Postgres remains the credential source of truth, while valid records use a positive-only Redis read-through cache with a configurable 60-second default TTL.
- [ ] Provisioning and revocation operations evict the relevant Redis cache entry after committing the Postgres change.
- [ ] Unknown public IDs are not negatively cached.
- [ ] API secrets never appear in responses, errors, or captured logs.
- [ ] Integration tests cover valid access, all generic failure cases, cache hit and miss behavior, TTL refresh, revocation, and continued Postgres authority.
