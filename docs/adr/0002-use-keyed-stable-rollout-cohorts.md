# Use keyed, stable rollout cohorts

Rollout evaluation uses HMAC-SHA-256 with a stable deployment secret over the null-delimited Flag Key, Environment, and Evaluation Subject, then maps the first unsigned 32 bits to a bucket from 0 through 99. This makes decisions deterministic, keeps lower-percentage cohorts contained within higher-percentage cohorts, and prevents predictable client-selected buckets; rotating the secret is therefore an explicit cohort-reshuffling operation.
