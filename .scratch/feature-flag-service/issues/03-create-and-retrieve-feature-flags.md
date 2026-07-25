# 03 — Create and retrieve Feature Flags

**What to build:** An authenticated feature owner can create one Environment-specific Feature Flag and retrieve it by its permanent composite identity without risking an accidental overwrite.

**Blocked by:** 02 — Authenticate API Credentials.

**Status:** ready-for-agent

- [ ] Postgres stores Feature Flags with Flag Key and Environment as the composite primary key and no surrogate identifier.
- [ ] Database constraints enforce required fields, strict lowercase kebab-case identifiers, Flag Key length up to 100, Environment length up to 50, and Rollout Percentage from zero through one hundred.
- [ ] Postgres owns timezone-aware creation and update timestamps, and the update timestamp is maintained by the database.
- [ ] `POST /v1/flags` requires explicit `key`, `environment`, `enabled`, and `rollout_percentage` fields and rejects unknown fields or silent normalization.
- [ ] Successful creation returns `201 Created`, a correct `Location` header, and the complete Feature Flag with ISO 8601 UTC timestamps.
- [ ] Repeated creation of the same Flag Key and Environment returns `409 FLAG_ALREADY_EXISTS` and does not change stored values.
- [ ] `GET /v1/flags/:key` requires `env` and returns the complete matching Feature Flag.
- [ ] A missing Flag Key and Environment returns `404 FLAG_NOT_FOUND`.
- [ ] The same Flag Key can be created independently in multiple Environments.
- [ ] Both routes require a valid API Credential and use the common validation and error contracts.
- [ ] HTTP integration tests verify success, composite identity, all validation boundaries, duplicate conflicts, timestamp behavior, and missing resources.
