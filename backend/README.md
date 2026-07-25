# Feature Flag Service

This is a compact Node.js/TypeScript implementation of a feature-flag service.
PostgreSQL stores flags, Redis stores durable token-bucket state, and Express
provides the API.

## Project structure

```text
src/
  controllers/   HTTP request and response handling
  middleware/    request ID, logging, authentication, rate limiting, errors
  models/        Feature Flag types
  repositories/  PostgreSQL queries
  routes/        endpoint-to-controller mapping
  services/      flag rules, evaluation, and Redis token-bucket logic
  validators/    Zod request validation
  utils/         error and response helpers
  app.ts         dependency composition only
  server.ts      process startup and shutdown
```

### What each folder and file does

| Location | Responsibility | Main methods / exports |
| --- | --- | --- |
| `server.ts` | Starts the process and closes connections on shutdown. | `main()` loads configuration, opens Postgres/Redis, starts Express. |
| `app.ts` | Composes the application; it contains no business rules. | `createApp()` creates function-based modules and registers routes. |
| `config.ts` | Reads and validates environment variables. | `loadConfig()` returns the typed `Config`. |
| `models/feature-flag.ts` | Defines the internal Feature Flag data shape. | `FeatureFlag`, `CreateFeatureFlag`, `UpdateFeatureFlag`. |
| `routes/` | Maps an HTTP method and path to a controller. | `createFlagRouter()`, `createEvaluationRouter()`. |
| `controllers/` | Converts HTTP requests into service calls and sends HTTP responses. | `createFlagController()` returns `create/list/get/update/remove/evaluate`; `healthController()`. |
| `validators/` | Defines strict Zod input rules. | `createFlagSchema`, `updateFlagSchema`, `keySchema`, `environmentSchema`, `subjectSchema`. |
| `services/flag-service.ts` | Owns CRUD behavior, not-found rules, and deterministic evaluation. | `create`, `list`, `get`, `update`, `delete`, `evaluate`. |
| `services/rate-limit-service.ts` | Runs the hand-written Redis Lua token-bucket operation. | `createRateLimitService()` returns `consume()`. |
| `repositories/flag-repository.ts` | Is the only layer that knows the SQL queries. | `create`, `list`, `find`, `update`, `delete`. |
| `middleware/` | Runs shared HTTP work before/after the controller. | request ID, completion logger, authentication, rate limit, error handler. |
| `utils/` | Holds reusable HTTP response and application-error helpers. | `sendError()`, `toFlagResponse()`, `HttpError`. |
| `db/init.sql` | Creates the database table, constraints, and timestamp trigger. | Runs automatically for a fresh Compose Postgres volume. |

## Run it

From this `backend` folder:

```bash
docker compose up --build
```

The API is available at `http://localhost:3001`. The local API key is
`local-demo-key`.

## Application flow

### Startup flow

```text
server.ts
  -> loadConfig() validates .env / Compose variables
  -> creates PostgreSQL Pool and Redis client
  -> confirms both dependencies are reachable
  -> createApp() wires repositories -> services -> controllers -> routes
  -> Express listens on port 3000 inside the container (3001 on your computer)
```

If PostgreSQL or Redis cannot be reached at startup, the service exits instead
of accepting requests that cannot work correctly.

### Protected request flow

```text
Request
  -> requestContext middleware generates X-Request-Id
  -> requestLogger records one safe completion event
  -> route matches /flags or /evaluate
  -> X-API-Key check
  -> Redis Lua token bucket (one bucket per API key)
  -> controller validates input using Zod
  -> flag service functions apply business rules
  -> repository functions read/write PostgreSQL
  -> controller sends JSON response
  -> errorHandler converts known/unexpected errors to safe JSON errors
```

`GET /health` is intentionally unauthenticated. All flag and evaluation routes
require `X-API-Key`.

### CRUD flow

For `POST /flags`, `PATCH /flags/:key`, and `DELETE /flags/:key`:

```text
flag-routes.ts -> controller functions -> service functions -> repository functions -> PostgreSQL
```

The controller validates request shape. The service translates duplicate flags
to `409 FLAG_ALREADY_EXISTS` and missing flags to `404 FLAG_NOT_FOUND`. The
repository executes parameterized SQL, so user input is never concatenated into
SQL strings. `key` and `environment` only identify a flag; `PATCH` changes only
`enabled` and/or `rollout_percentage`.

### Evaluation flow

```text
GET /evaluate/:key?env=prod
  -> require X-Evaluation-Subject
  -> load flag by (key, environment)
  -> if enabled is false: return enabled=false
  -> derive a stable bucket from HMAC-SHA256
  -> return enabled = bucket < rollout_percentage
```

For evaluation, the service requires `X-Evaluation-Subject`. It calculates:

```text
bucket = HMAC-SHA256(ROLLOUT_SECRET, key + "\\0" + environment + "\\0" + subject)
```

The first 32 bits map to bucket `0..99`. A flag is on only when `enabled` is
true and `bucket < rollout_percentage`. Thus the same subject gets a stable
answer for an unchanged flag, while different flags/environments get separate
cohorts.

### Rate-limit flow

`RateLimitService.consume()` sends one Lua script to Redis. Redis uses its own
clock, refills the bucket, subtracts one token when possible, stores the new
state, and returns the remaining tokens and retry time - all atomically. The key
uses a SHA-256 fingerprint, never the raw API key. Redis AOF persists that state
to disk, so restarting the API container does not reset a caller's quota.

## Test every API manually

The commands below use `curl.exe`, which works in Windows PowerShell without
confusing PowerShell's `curl` alias. In Bash, `curl.exe` can be replaced with
`curl`.

Start the service from this folder:

```powershell
docker compose up --build -d
docker compose ps
```

Set small reusable PowerShell variables:

```powershell
$baseUrl = 'http://localhost:3001'
$apiKey = 'local-demo-key'
```

### 1. Health check

```powershell
curl.exe -i "$baseUrl/health"
```

Expect `200` and `{"status":"ok"}`. This endpoint does not require an API
key because Docker/hosting platforms use it to check service health.

### 2. Authentication failure

```powershell
curl.exe -i "$baseUrl/flags"
curl.exe -i "$baseUrl/flags" -H 'X-API-Key: wrong-key'
```

Both must return the same `401 UNAUTHORIZED` response. This avoids revealing
whether an API key is missing or merely incorrect.

### 3. Create a flag

```powershell
curl.exe -i -X POST "$baseUrl/flags" -H "X-API-Key: $apiKey" -H 'Content-Type: application/json' -d '{"key":"new-checkout-flow","environment":"prod","enabled":true,"rollout_percentage":50}'
```

Expect `201 Created`, a `Location` header, and the created flag including its
server-generated timestamps. Run the same command again to verify duplicate
creation returns `409 FLAG_ALREADY_EXISTS` rather than overwriting the flag.

### 4. List flags

```powershell
curl.exe -i "$baseUrl/flags" -H "X-API-Key: $apiKey"
curl.exe -i "$baseUrl/flags?env=prod" -H "X-API-Key: $apiKey"
```

### 5. Get one flag

```powershell
curl.exe -i "$baseUrl/flags/new-checkout-flow?env=prod" -H "X-API-Key: $apiKey"
```

### 6. Update a flag

```powershell
curl.exe -i -X PATCH "$baseUrl/flags/new-checkout-flow?env=prod" -H "X-API-Key: $apiKey" -H 'Content-Type: application/json' -d '{"rollout_percentage":75}'
```

Only `enabled` and `rollout_percentage` are accepted. For example, this should
return `400 VALIDATION_ERROR` because identity fields cannot be changed:

```powershell
curl.exe -i -X PATCH "$baseUrl/flags/new-checkout-flow?env=prod" -H "X-API-Key: $apiKey" -H 'Content-Type: application/json' -d '{"environment":"dev"}'
```

### 7. Evaluate a flag

```powershell
curl.exe -i "$baseUrl/evaluate/new-checkout-flow?env=prod" -H "X-API-Key: $apiKey" -H 'X-Evaluation-Subject: user-123'
```

Expected response shape:

```json
{"key":"new-checkout-flow","environment":"prod","enabled":true}
```

Call it again with the same subject; its decision remains the same unless the
flag's enabled state, rollout percentage, or rollout secret changes. Omitting
`X-Evaluation-Subject` must return `400 VALIDATION_ERROR`.

### 8. Delete a flag

```powershell
curl.exe -i -X DELETE "$baseUrl/flags/new-checkout-flow?env=prod" -H "X-API-Key: $apiKey"
curl.exe -i "$baseUrl/flags/new-checkout-flow?env=prod" -H "X-API-Key: $apiKey"
```

The first response is `204 No Content`; the second is `404 FLAG_NOT_FOUND`.

### 9. Test the rate limiter

The Compose defaults allow a burst of 100 requests and refill 50 tokens each
second. Run this loop immediately after starting a fresh stack to see a mix of
`200` and, after the burst is exhausted, `429` responses:

```powershell
1..110 | ForEach-Object {
  curl.exe -s -o NUL -w "%{http_code}`n" "$baseUrl/flags" -H "X-API-Key: $apiKey"
}
```

Responses include `RateLimit-Limit`, `RateLimit-Remaining`, and, when limited,
`Retry-After`. To reset local Postgres and Redis state for a completely fresh
test, use `docker compose down -v` and then start again. This deletes local
Compose data volumes.

## How rate limiting survives restarts

The token bucket runs atomically as a small Lua script inside Redis. Its key is
derived from a SHA-256 fingerprint of the API key, so raw API keys do not appear
in Redis keys or logs. Redis AOF persistence is enabled in Docker Compose;
restarting only the API container does not reset quotas.

Why Redis: in-memory state resets per process and does not work across replicas.
PostgreSQL could persist state but would require a hot write on every request.
Redis provides an atomic, fast shared state store, which is the better fit for a
high-volume evaluation endpoint.

If Redis is unavailable, protected routes return `503 RATE_LIMITER_UNAVAILABLE`
instead of bypassing the limit.

## Deliberate simplifications

- API keys are configured through `API_KEYS`; a production service should store
  hashed, revocable credentials in PostgreSQL.
- There is no Redis cache for flags; PostgreSQL is read directly.
- Docker Compose is the local deployment. To deploy, provide the environment
  variables to a Node host plus managed Postgres and Redis, then expose the API.
- Add integration tests, migrations, pagination, credential provisioning, and
  observability before treating this as a production service.
