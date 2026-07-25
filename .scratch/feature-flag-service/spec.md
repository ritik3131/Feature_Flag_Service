Status: ready-for-agent

# Feature Flag Service

## Problem Statement

Teams need to change whether a feature is available in a particular Environment without rebuilding or redeploying their applications. They need a small, remotely accessible system for managing Feature Flags and obtaining fast, deterministic Evaluation Decisions for individual Evaluation Subjects.

The system must also protect itself under heavy traffic. Every authenticated API Credential needs an independently configurable quota, and consuming or restarting the application process must not reset that quota. The deployed result must be testable at a public URL, reproducible locally, and clear enough for an interviewer to inspect and discuss.

## Solution

Build a versioned REST service using Node.js 24 LTS, TypeScript, Express, Prisma ORM, Postgres, and Redis-compatible storage.

Postgres is the source of truth for Feature Flags and API Credentials. Redis is a read-through cache for Feature Flags and API Credentials and is the authoritative store for token-bucket state. Feature evaluation combines the Feature Flag's Enabled State with a deterministic, secret-keyed Rollout Cohort calculation for the supplied Evaluation Subject.

The service provides strict CRUD operations, environment filtering, bounded pagination, deterministic evaluation, custom API-key authentication, structured request logging, and a hand-rolled token-bucket limiter. It is locally runnable through Docker Compose and deployable at no cost using a Render Free web service, Neon Free Postgres, and Upstash Redis Free.

## User Stories

1. As a feature owner, I want to create a Feature Flag for an Environment, so that I can control a feature without redeploying an application.
2. As a feature owner, I want to reuse a Flag Key in different Environments, so that development, staging, and production exposure can be managed independently.
3. As a feature owner, I want duplicate creation to fail, so that creating a flag can never overwrite existing production configuration.
4. As a feature owner, I want to list Feature Flags, so that I can inspect the currently managed configuration.
5. As a feature owner, I want to filter the list by Environment, so that I can focus on one deployment stage.
6. As a feature owner, I want list results to be bounded and paginated, so that the management endpoint cannot return an unbounded dataset.
7. As a feature owner, I want list results to be deterministically ordered, so that pagination is predictable.
8. As a feature owner, I want to retrieve one Feature Flag by Flag Key and Environment, so that I can inspect its current state.
9. As a feature owner, I want to patch only Enabled State, only Rollout Percentage, or both, so that I do not need to resend unchanged state.
10. As a feature owner, I want Flag Key and Environment to remain immutable, so that updates cannot silently rename or move a Feature Flag.
11. As a feature owner, I want deletion to report whether a Feature Flag existed, so that mistakes in its identity are visible.
12. As a feature owner, I want the Enabled State to act as an emergency master switch, so that I can turn a feature off for every Evaluation Subject immediately under normal cache propagation.
13. As a feature owner, I want Rollout Percentage to control exposure only when Enabled State is enabled, so that gradual rollout and emergency shutdown have distinct meanings.
14. As a feature owner, I want Rollout Percentage constrained to zero through one hundred, so that invalid exposure policies cannot be stored.
15. As an API Client, I want to request an Evaluation Decision for a Flag Key, Environment, and Evaluation Subject, so that my application knows whether to expose a feature.
16. As an API Client, I want the same Evaluation Subject to receive the same decision for an unchanged Feature Flag, so that behavior does not flicker between requests.
17. As an API Client, I want rollout cohorts to remain nested as percentage increases, so that increasing rollout does not remove access from previously included subjects.
18. As an API Client, I want different Feature Flags to produce independent Rollout Cohorts, so that a subject is not universally included or excluded across features.
19. As an API Client, I want missing Feature Flags to return a clear not-found error rather than a fabricated off decision, so that configuration mistakes remain visible.
20. As an API Client, I want evaluation responses to remain minimal, so that the hottest endpoint transfers only necessary information.
21. As an API Client, I want Evaluation Subjects excluded from response bodies and logs, so that identifiers are not unnecessarily exposed.
22. As an API Client, I want a generic authentication error, so that credential enumeration is not possible through error differences.
23. As an API Client, I want my API Credential quota to be independent from other credentials, so that another client cannot consume my allowance.
24. As an API Client, I want my quota capacity and refill rate to be configurable, so that different clients can receive appropriate traffic limits.
25. As an API Client, I want short traffic bursts to be accepted up to my bucket capacity, so that harmless spikes do not immediately fail.
26. As an API Client, I want a structured rate-limit response and retry timing, so that I can back off correctly after exhausting quota.
27. As a system operator, I want token-bucket state outside the application process, so that restarting or replacing the process does not reset quotas.
28. As a system operator, I want one atomic token-bucket operation, so that concurrent requests cannot overspend a quota.
29. As a system operator, I want Redis time to drive refill calculations, so that clock skew between application replicas cannot distort quotas.
30. As a system operator, I want the application to fail closed when the limiter is unavailable, so that degraded infrastructure cannot result in unlimited Postgres traffic.
31. As a system operator, I want Postgres to remain the sole source of truth for API Credentials, so that Redis never becomes a conflicting credential registry.
32. As a system operator, I want credentials stored as secret hashes, so that a database leak does not directly reveal usable API keys.
33. As a system operator, I want API Credential cache entries explicitly evicted on revocation, so that revocation normally takes effect immediately.
34. As a system operator, I want structured completion logs with request IDs, status, and duration, so that requests can be traced without exposing secrets.
35. As a hosting platform, I want an unauthenticated liveness endpoint, so that I can determine whether the process is running.
36. As a hosting platform, I want an unauthenticated readiness endpoint, so that I can stop routing traffic when Postgres or Redis is unavailable.
37. As a system operator, I want graceful shutdown, so that deployment termination does not abruptly drop in-flight requests.
38. As a developer, I want strict runtime validation and database constraints, so that malformed state is rejected at both ingress and persistence.
39. As a developer, I want reproducible local infrastructure, so that Postgres and Redis behavior can be tested through Docker Compose.
40. As a developer, I want versioned migrations applied before application startup, so that the application never serves against an outdated schema.
41. As an interviewer, I want documented architectural decisions and trade-offs, so that the implementation can be evaluated beyond whether endpoints work.
42. As an interviewer, I want automated behavior and load tests, so that deterministic rollout and concurrency claims are demonstrated rather than asserted.
43. As an evaluator, I want a public repository and live URL with setup instructions, so that I can run and inspect the assignment.

## Implementation Decisions

### Domain and identity

- A Feature Flag is permanently identified by the composite pair of Flag Key and Environment. The same Flag Key may exist once in each Environment.
- Flag Key and Environment are immutable after creation.
- Flag Key and Environment use strict, lowercase, URL-safe kebab case. Inputs are rejected rather than trimmed or normalized.
- Flag Key is limited to 100 characters and Environment to 50 characters.
- Environment names are extensible rather than restricted to dev, staging, and prod.
- Enabled State is the master switch. When disabled, every Evaluation Decision is off regardless of Rollout Percentage.
- When Enabled State is enabled, buckets lower than Rollout Percentage evaluate on. Zero therefore includes no subjects and one hundred includes all subjects.
- A missing Feature Flag produces no Evaluation Decision and returns a not-found error.

### HTTP contract

- All feature routes are under the `/v1` prefix.
- The management routes are:
  - `POST /v1/flags`
  - `GET /v1/flags`
  - `GET /v1/flags/:key`
  - `PATCH /v1/flags/:key`
  - `DELETE /v1/flags/:key`
- The evaluation route is `GET /v1/evaluate/:key`.
- Every environment-qualified route uses the required `env` query parameter. The list route treats `env` as an optional filter.
- Creation requires explicit `key`, `environment`, `enabled`, and `rollout_percentage` fields. Timestamps are server-generated.
- Duplicate creation returns `409 Conflict` with code `FLAG_ALREADY_EXISTS`; creation never acts as an upsert.
- Creation returns `201 Created`, a `Location` header, and the complete created Feature Flag.
- Single retrieval returns the complete Feature Flag or `404 Not Found` with code `FLAG_NOT_FOUND`.
- Update uses partial `PATCH` semantics and accepts only `enabled` and `rollout_percentage`. At least one field is required. Unknown fields, wrong types, and out-of-range values are rejected.
- Update returns `200 OK` and the complete updated Feature Flag. Concurrent updates use last-write-wins; each request changes only supplied fields.
- Deleting an existing Feature Flag returns `204 No Content`. Deleting a missing Feature Flag returns `404 Not Found`.
- Repeated deletion remains idempotent because the resulting resource state remains absent even when response statuses differ.
- List pagination uses `limit` and `offset`, ordered by Environment and Flag Key. Default limit is 50 and maximum limit is 100.
- The list response contains `items` and pagination metadata containing `limit`, `offset`, and `has_more`. Fetching one extra record determines `has_more`; no total-count query is required.
- All successful timestamps are ISO 8601 UTC strings.
- Every failure uses one structured error envelope containing an error code, safe message, and request ID. Only validation errors contain safe field-level details.
- Unexpected failures return a generic internal error and never expose stack traces, SQL, Redis commands, or secrets.

### Evaluation contract

- Evaluation requires `X-Evaluation-Subject`.
- An Evaluation Subject is opaque, case-sensitive, non-empty, and at most 128 characters.
- Callers should use pseudonymous stable identifiers rather than emails or direct personal data.
- The service never stores, echoes, or logs Evaluation Subjects.
- Successful evaluation returns only Flag Key, Environment, and the final boolean decision.
- Rollout calculation follows ADR-0002. It uses HMAC-SHA-256 with a stable deployment secret over the null-delimited Flag Key, Environment, and Evaluation Subject.
- The first unsigned 32 bits of the digest are divided by 2^32, multiplied by 100, and floored to obtain a bucket from zero through ninety-nine.
- The final decision is on only when Enabled State is enabled and the bucket is lower than Rollout Percentage.
- The rollout secret is supplied as deployment configuration. Rotating it is an explicit operation that reshuffles every Rollout Cohort.

### API Credential authentication

- Clients send credentials through `X-API-Key`.
- A credential has the form `ff_<public-key-id>.<secret>`, where the secret is generated from 256 bits of cryptographically secure randomness.
- Postgres stores the public key ID, SHA-256 hash of the secret, owner metadata, active status, quota policy, and timestamps. It never stores the complete credential.
- Authentication parses the public ID, loads the corresponding active record, hashes the presented secret, and uses a timing-safe comparison.
- Missing, malformed, unknown, incorrect, and revoked credentials all return `401 Unauthorized` with code `UNAUTHORIZED` and the same generic message.
- Postgres is the credential source of truth. Redis is a positive-only read-through cache.
- Valid credential records are cached for a configurable TTL with a 60-second default.
- Credential provisioning and revocation explicitly evict the cache entry after the Postgres change. The TTL bounds stale authorization if eviction fails.
- Unknown credential IDs are not negatively cached in this version.
- Credential administration is performed through a seed or operational script, not public HTTP endpoints.

### Token-bucket rate limiting

- The limiter is implemented by the project; no off-the-shelf rate-limiting package is used.
- There is one token bucket per API Credential, shared across evaluation and management routes.
- Bucket capacity and refill rate per second belong to the API Credential and are stored in Postgres.
- The seeded demonstration credential uses capacity 200, refill rate 100 tokens per second, and request cost one token.
- Redis is the authoritative quota store as established by ADR-0001.
- One atomic Lua operation reads bucket state, obtains Redis server time, lazily refills tokens, caps at capacity, consumes one token when available, persists state, and returns allowed status, remaining tokens, and retry delay.
- Bucket state contains the available-token value and last-refill timestamp.
- Bucket keys may expire only after enough idle time to refill fully. Recreating an expired fully refilled bucket is semantically equivalent to retaining it.
- A depleted bucket returns `429 Too Many Requests` with code `RATE_LIMIT_EXCEEDED`.
- Rate-limit responses include `Retry-After`, `RateLimit-Limit`, `RateLimit-Remaining`, and `RateLimit-Reset`. Retry timing rounds upward.
- Successful protected responses also include limit and remaining-token information.
- Redis operations use a 100-millisecond command timeout and no request-level retry.
- If authoritative limiter state cannot be accessed within the timeout, the service fails closed with `503 Service Unavailable` and code `RATE_LIMITER_UNAVAILABLE`.

### Feature Flag caching

- Postgres is the Feature Flag source of truth. Redis is a read-through cache for evaluation.
- Existing Feature Flags have a 30-second cache TTL with small random jitter to avoid synchronized expiration.
- Missing Feature Flags may be represented by a sentinel with a five-second TTL.
- CRUD changes commit to Postgres first and then invalidate the corresponding cache entry.
- The cache is deliberately eventually consistent. Normally invalidation propagates a change immediately; failed or racing invalidation may return stale evaluation until TTL expiry.
- Redis cache read failures may fall back to Postgres only after the request's authoritative rate-limit operation has succeeded. A general Redis outage still fails at the limiter.

### Persistence

- Prisma ORM provides typed Postgres access and versioned migrations.
- The Feature Flag table uses Flag Key and Environment as its composite primary key; it has no surrogate UUID.
- The Feature Flag table contains Enabled State, Rollout Percentage, created timestamp, and updated timestamp.
- The API Credential table uses the public key ID as its stable identity and contains the credential hash, owner metadata, active status, bucket capacity, refill rate, and timestamps.
- API validation is duplicated with Postgres constraints for durable invariants.
- Postgres constraints enforce non-null fields, identifier format and length, Rollout Percentage from zero through one hundred, positive quota values, and composite Feature Flag identity.
- Postgres owns `created_at` and `updated_at` using timezone-aware timestamps. A database trigger refreshes `updated_at`.
- Production migrations use `prisma migrate deploy`.

### Modules and middleware

- The implementation uses four deep modules: HTTP, Authentication, Rate Limiter, and Feature Flags.
- The HTTP Module owns Express routing, Zod parsing, request logging, status mapping, and the common error envelope.
- The Authentication Module hides credential parsing, caching, Postgres lookup, hashing, and generic authentication failures behind a small interface.
- The Rate-Limiter Module hides Lua execution, Redis timing, quota decisions, headers, and unavailable-state behavior behind a single consume operation.
- The Feature-Flags Module owns CRUD rules, Postgres persistence, Redis cache coordination, and deterministic evaluation.
- Prisma and Redis clients are created at application composition time and injected into modules.
- No repository interfaces are introduced solely for testing when only one Prisma adapter exists.
- Protected middleware order is request ID and completion logger, authentication, token-bucket limiter, JSON body parser, route handler, and centralized error mapping.
- Parsing request bodies occurs after authentication and quota consumption so unauthorized callers cannot spend application work on large JSON payloads.
- The application enforces a conservative JSON body-size limit.

### Logging and operational behavior

- The project implements its own Express request-logging middleware rather than using a prebuilt request-logging middleware.
- Exactly one structured JSON completion event is emitted per request with request ID, method, matched route template, status code, duration, and public API Credential ID when authenticated.
- Raw URLs, query strings, request bodies, API secrets, and Evaluation Subjects are never logged.
- Unexpected errors produce a separate internal error event with request ID and stack trace.
- `GET /health/live` is unauthenticated and reports only whether the process is running.
- `GET /health/ready` is unauthenticated and reports readiness only after short Postgres and Redis probes succeed.
- Health responses expose no connection or credential details.
- On `SIGTERM` or `SIGINT`, readiness fails immediately, new connections stop, in-flight requests receive up to ten seconds to finish, and Prisma and Redis clients close before exit.

### Runtime, local development, and deployment

- Runtime is Node.js 24 LTS with TypeScript and Express.
- npm is the package manager and its lockfile is committed.
- Zod validates request bodies, path parameters, query parameters, headers, and deployment configuration.
- Local development uses Docker Compose for the application, Postgres, and Redis-compatible storage.
- A multi-stage Dockerfile supplies the application image to Docker Compose and Render.
- The free public deployment uses Render Free for the web process, Neon Free for Postgres, and Upstash Redis Free for persistent Redis-compatible storage.
- Resources should be created in nearby regions to minimize cross-provider latency.
- Upstash persistence, rather than configurable AOF, satisfies the application-restart durability requirement on the free deployment. Its free tier lacks paid high-availability replication and has command limits suitable for a demonstration rather than sustained production load.
- Render Free cold starts and Neon startup latency are accepted deployment limitations and must be disclosed in the README.
- Render Free does not provide the paid pre-deploy migration hook. Container startup runs `prisma migrate deploy` before starting Express; the application does not become ready if migrations fail.
- Secrets and connection URLs are deployment configuration and are never committed.
- The repository includes setup instructions, configuration descriptions, example curl commands, design decisions, documented free-tier limitations, and future improvements.
- The finished implementation is pushed to a public or invite-shared GitHub/GitLab repository and exposes its live base URL in the README.

## Testing Decisions

- Tests assert externally observable behavior and survive internal refactoring. They do not assert private method calls, Redis command sequences, Prisma call shapes, or internal cache data unless that state is itself the contract under test.
- The primary testing seam is the assembled Express HTTP interface using real disposable Postgres and Redis-compatible containers.
- The narrow pure seam is rollout calculation, used for exhaustive deterministic hashing and boundary cases without I/O.
- The load seam is a running HTTP server exercised concurrently.
- There is no existing application-test prior art because the repository begins with documentation only.
- Unit coverage includes master-switch behavior, zero and one-hundred rollout boundaries, stable subjects, different flags producing independent cohorts, monotonic cohort inclusion, strict identifier validation, subject length, pagination validation, and error mapping.
- HTTP integration coverage includes every CRUD success response, composite identity across Environments, duplicate conflict, missing resources, strict create validation, partial update validation, immutable identity, deterministic list ordering, filtering, pagination, and repeated deletion.
- Authentication coverage includes missing, malformed, unknown, incorrect, inactive, and valid credentials, while verifying indistinguishable public failures and absence of secret material in logs.
- Credential-cache coverage verifies positive cache hits, Postgres fallback on misses, explicit eviction, TTL refresh, and continued Postgres authority.
- Rate-limiter coverage uses real concurrent requests to verify initial burst capacity, refill, one shared bucket per credential, isolation between credentials, custom per-credential policies, exact atomic denial at capacity, headers, retry timing, and persistence across application-process restart.
- Redis time rather than application time is verified by controlling or observing elapsed Redis time without relying on mocked Node clocks for integration behavior.
- Redis-unavailable coverage verifies a short timeout, no inline retry, `503 RATE_LIMITER_UNAVAILABLE`, and no route-handler execution.
- Feature Flag cache coverage verifies read-through behavior, positive and missing TTL policies, invalidation after writes, and explicitly bounded eventual consistency.
- Evaluation coverage verifies the accepted HMAC mapping against fixed vectors so future implementations cannot silently reshuffle Rollout Cohorts.
- Logging tests capture output and verify request correlation, completion fields, generic internal errors, and redaction of API keys, Evaluation Subjects, raw URLs, query strings, and bodies.
- Health tests verify unauthenticated liveness, dependency-aware readiness, and absence of infrastructure detail.
- Shutdown tests verify readiness transition, connection draining, dependency closure, and the ten-second maximum window.
- Migration tests apply the full migration history to an empty Postgres database and verify required constraints and timestamp behavior.
- A load-test script drives concurrent evaluation requests and reports throughput, latency, stable decisions, allowed-request count, and controlled `429` responses.
- The free hosted environment is smoke-tested for liveness, readiness, authentication, one CRUD lifecycle, deterministic evaluation, rate-limit headers, and public reachability.

## Out of Scope

- Pre-authentication IP rate limiting or edge abuse protection.
- API Client or API Credential management endpoints.
- Role-based access control or separate management and evaluation permissions.
- Multiple buckets per API Credential or separate route-class quotas.
- Optimistic concurrency, row versions, or `If-Match` handling.
- Audit history for Feature Flag changes.
- A management user interface.
- Multivariate flags, prerequisite flags, user attributes, targeting rules, segments, or scheduled activation.
- Streaming invalidation, webhooks, or SDK-based local evaluation.
- Strong consistency between Postgres and Redis.
- A global quota across all API Credentials.
- Paid high-availability infrastructure, uptime SLAs, multi-zone Redis replication, or elimination of free-tier cold starts.
- A fallback limiter when Redis is unavailable.
- A pre-deploy migration job on Render Free.
- Automated API-key rotation or rollout-secret rotation.
- Comprehensive metrics, tracing, dashboards, and alerting beyond structured logs and health checks.
- Automatic API version negotiation or versions other than `/v1`.

## Further Notes

- ADR-0001 establishes Redis as authoritative for durable token-bucket state and requires fail-closed behavior when it is unavailable.
- ADR-0002 fixes the stable rollout-cohort algorithm. Any future change must be treated as a user-reshuffling migration rather than a harmless refactor.
- The no-cost deployment proves restart persistence but does not prove sustained production throughput because Upstash Free has a finite monthly command allowance and Render Free may suspend unusually high outbound traffic.
- The README should clearly separate locally demonstrated load behavior from hosted free-tier capacity.
- Future production hardening should first add edge abuse protection, paid highly available Redis, a dedicated migration release step, optimistic management updates, audit history, and observability.
