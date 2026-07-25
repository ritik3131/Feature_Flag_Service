# Feature Flag Service

A Node.js and TypeScript service for managing and evaluating feature flags. The
service uses Express, PostgreSQL, Redis, Prisma, and Zod.

## Current implementation status

Ticket 01, the runnable service foundation, is complete. The current code
includes:

- Express application startup and graceful shutdown
- Environment-variable validation
- PostgreSQL and Redis dependency connections
- Liveness and readiness endpoints
- Request IDs and structured error responses
- Docker Compose development environment
- Prisma migration infrastructure
- Integration tests using disposable PostgreSQL and Redis containers

Feature-flag CRUD, authentication, evaluation, caching, and rate limiting are
planned in later tickets and are not available yet.

## Architecture

```mermaid
flowchart LR
    Client["HTTP client"] --> App["Express API"]
    App --> Postgres["PostgreSQL"]
    App --> Redis["Redis"]

    subgraph Docker["Docker Compose"]
        App
        Postgres
        Redis
    end
```

PostgreSQL will be the durable source of truth for feature flags and API
credentials. Redis will be used for read-through caching and persistent
token-bucket rate-limit state. At the current stage, both dependencies are
connected and checked by the readiness endpoint.

## Service startup flow

```mermaid
flowchart TD
    Start["Start Node.js process"] --> Config["Load environment variables"]
    Config --> Validate["Validate configuration with Zod"]
    Validate -->|Invalid| ExitConfig["Log generic configuration error and exit"]
    Validate -->|Valid| Create["Create Prisma and Redis clients"]
    Create --> Connect["Connect to PostgreSQL and Redis"]
    Connect -->|Failure| ExitDependency["Log dependency startup error and exit"]
    Connect -->|Success| Express["Create Express application"]
    Express --> Listen["Listen for HTTP requests"]
```

The service fails fast when its configuration is invalid or a required
dependency cannot be reached. This prevents an unusable instance from accepting
traffic.

## HTTP request flow

Every request passes through the following flow:

1. The service accepts an incoming HTTP request.
2. Request-ID middleware generates a new ID.
3. The JSON parser enforces the configured request-body size limit.
4. Express routes the request to the matching handler.
5. The handler returns a response containing `X-Request-Id`.
6. Errors use the common structured error shape.

```mermaid
flowchart LR
    Request["Incoming request"] --> RequestId["Assign request ID"]
    RequestId --> Json["Parse bounded JSON body"]
    Json --> Route["Route handler"]
    Route --> Response["JSON response with X-Request-Id"]
    Json -->|Invalid or too large| Error["Structured error response"]
    Route -->|Unknown route| Error
```

The health endpoints behave differently:

- `GET /health/live` checks only whether the Node.js process can serve a
  request. It does not contact PostgreSQL or Redis.
- `GET /health/ready` runs a PostgreSQL `SELECT 1` and Redis `PING`
  concurrently, with a short timeout. It returns `200` only when both
  dependencies are available.

## Current endpoints

| Method | Path | Purpose | Successful response |
| --- | --- | --- | --- |
| `GET` | `/health/live` | Process liveness | `200 {"status":"ok"}` |
| `GET` | `/health/ready` | PostgreSQL and Redis readiness | `200 {"status":"ready"}` |

An unknown route returns:

```json
{
  "error": {
    "code": "NOT_FOUND",
    "message": "Route not found."
  },
  "request_id": "generated-or-supplied-request-id"
}
```

An unavailable dependency causes `/health/ready` to return HTTP `503`:

```json
{
  "error": {
    "code": "NOT_READY",
    "message": "Service dependencies are unavailable."
  },
  "request_id": "generated-or-supplied-request-id"
}
```

## Prerequisites

- Node.js 24
- npm
- Docker Desktop with Docker Compose

## Run with Docker Compose

Build and start the API, PostgreSQL, and Redis:

```bash
docker compose up --build -d
```

Check container health:

```bash
docker compose ps
```

The API is available at `http://localhost:3000`.

Stop the stack without deleting its named volumes:

```bash
docker compose down
```

To also delete the local PostgreSQL and Redis data, run
`docker compose down -v`. This is destructive and should only be used when a
clean local environment is wanted.

## Apply database migrations

The initial migration is versioned in `prisma/migrations`. With the Compose
PostgreSQL container running, apply it from PowerShell:

```powershell
$env:DATABASE_URL = 'postgresql://postgres:postgres@127.0.0.1:5432/feature_flags'
npm run prisma:migrate:deploy
```

From Bash:

```bash
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/feature_flags npm run prisma:migrate:deploy
```

The application container does not run migrations automatically yet. A later
deployment ticket will add a startup or release migration strategy.

## Test the running service manually

### 1. Test liveness

With curl:

```bash
curl -i http://localhost:3000/health/live
```

With PowerShell:

```powershell
Invoke-RestMethod http://localhost:3000/health/live
```

Expected body:

```json
{"status":"ok"}
```

### 2. Test readiness

With curl:

```bash
curl -i http://localhost:3000/health/ready
```

With PowerShell:

```powershell
Invoke-RestMethod http://localhost:3000/health/ready
```

Expected body while PostgreSQL and Redis are healthy:

```json
{"status":"ready"}
```

### 3. Test request-ID generation

```bash
curl -i http://localhost:3000/health/live
```

The response headers should contain a generated UUID similar to:

```text
X-Request-Id: 57e3376b-eae0-45d9-881b-e1ce3b93a426
```

### 4. Test an unknown route

```bash
curl -i http://localhost:3000/does-not-exist
```

Expect HTTP `404` and a structured `NOT_FOUND` response.

### 5. Test readiness failure and recovery

Stop Redis:

```bash
docker compose stop redis
```

Call readiness again:

```bash
curl -i http://localhost:3000/health/ready
```

Expect HTTP `503` with error code `NOT_READY`. Liveness should continue to
return HTTP `200` because the Node.js process is still running:

```bash
curl -i http://localhost:3000/health/live
```

Restart Redis:

```bash
docker compose start redis
```

After Redis becomes healthy, `/health/ready` should return HTTP `200` again.
The same failure test can be performed with PostgreSQL by replacing `redis`
with `postgres`.

## Run automated checks

Install dependencies:

```bash
npm install
```

Run the integration tests:

```bash
npm test
```

The tests start disposable PostgreSQL and Redis containers, so Docker Desktop
must be running.

Run static type checking and produce a build:

```bash
npm run typecheck
npm run build
```

Validate the Compose configuration:

```bash
docker compose config --quiet
```

On Windows, if `npm` resolves to a broken user-level shim, invoke the installed
Node.js copy directly:

```powershell
& 'C:\Program Files\nodejs\npm.cmd' test
```

## Configuration

Copy `.env.example` to `.env` when running the service directly rather than
through Docker Compose.

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | Runtime environment |
| `HOST` | Address on which Express listens |
| `PORT` | HTTP port |
| `DATABASE_URL` | PostgreSQL connection URL |
| `REDIS_URL` | Redis connection URL |
| `READINESS_TIMEOUT_MS` | Maximum duration of readiness dependency checks |
| `JSON_BODY_LIMIT` | Maximum accepted JSON request-body size |

Configuration is validated before the service starts.

## Planned feature flow

Later tickets will extend the request flow to:

```mermaid
flowchart LR
    Client["Authenticated client"] --> Auth["API-key authentication"]
    Auth --> Limit["Redis token-bucket rate limit"]
    Limit --> Route["Versioned flag API"]
    Route --> Cache["Redis read-through cache"]
    Cache --> Database["PostgreSQL source of truth"]
    Route --> Evaluate["Stable HMAC rollout evaluation"]
```

The planned API will support:

- Flag CRUD using immutable `(key, environment)` identity
- Updates limited to `enabled` and `rollout_percentage`
- Evaluation requiring `X-Evaluation-Subject`
- `enabled` as the master switch and rollout percentage as exposure control
- Stable HMAC-SHA256 rollout cohorts
- API-key authentication backed by hashed credentials
- One persistent Redis token bucket per API credential
- A fail-closed `503 RATE_LIMITER_UNAVAILABLE` response when Redis cannot
  perform rate limiting within its short timeout
