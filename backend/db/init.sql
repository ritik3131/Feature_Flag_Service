CREATE TABLE IF NOT EXISTS feature_flags (
  "key" VARCHAR(100) NOT NULL,
  environment VARCHAR(50) NOT NULL,
  enabled BOOLEAN NOT NULL,
  rollout_percentage INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("key", environment),
  CONSTRAINT feature_flags_key_format CHECK ("key" ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  CONSTRAINT feature_flags_environment_format CHECK (environment ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  CONSTRAINT feature_flags_rollout_range CHECK (rollout_percentage BETWEEN 0 AND 100)
);

CREATE OR REPLACE FUNCTION set_feature_flags_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS feature_flags_set_updated_at ON feature_flags;
CREATE TRIGGER feature_flags_set_updated_at
BEFORE UPDATE ON feature_flags
FOR EACH ROW EXECUTE FUNCTION set_feature_flags_updated_at();
