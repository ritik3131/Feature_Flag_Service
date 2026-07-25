import type { Pool } from "pg";

import type { CreateFeatureFlag, FeatureFlag, UpdateFeatureFlag } from "../models/feature-flag.js";

type FlagRow = {
  created_at: Date;
  enabled: boolean;
  environment: string;
  key: string;
  rollout_percentage: number;
  updated_at: Date;
};

function mapRow(row: FlagRow): FeatureFlag {
  return {
    key: row.key,
    environment: row.environment,
    enabled: row.enabled,
    rolloutPercentage: row.rollout_percentage,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function createFlagRepository(pool: Pool) {
  async function create(flag: CreateFeatureFlag): Promise<FeatureFlag> {
    const result = await pool.query<FlagRow>(
      `INSERT INTO feature_flags ("key", environment, enabled, rollout_percentage)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [flag.key, flag.environment, flag.enabled, flag.rolloutPercentage],
    );
    return mapRow(result.rows[0]!);
  }

  async function list(environment?: string): Promise<FeatureFlag[]> {
    const result = environment === undefined
      ? await pool.query<FlagRow>("SELECT * FROM feature_flags ORDER BY environment, \"key\"")
      : await pool.query<FlagRow>("SELECT * FROM feature_flags WHERE environment = $1 ORDER BY \"key\"", [environment]);
    return result.rows.map(mapRow);
  }

  async function find(key: string, environment: string): Promise<FeatureFlag | null> {
    const result = await pool.query<FlagRow>(
      "SELECT * FROM feature_flags WHERE \"key\" = $1 AND environment = $2",
      [key, environment],
    );
    return result.rows[0] === undefined ? null : mapRow(result.rows[0]);
  }

  async function update(key: string, environment: string, update: UpdateFeatureFlag): Promise<FeatureFlag | null> {
    const result = await pool.query<FlagRow>(
      `UPDATE feature_flags SET enabled = COALESCE($3, enabled),
       rollout_percentage = COALESCE($4, rollout_percentage)
       WHERE "key" = $1 AND environment = $2 RETURNING *`,
      [key, environment, update.enabled ?? null, update.rolloutPercentage ?? null],
    );
    return result.rows[0] === undefined ? null : mapRow(result.rows[0]);
  }

  async function remove(key: string, environment: string): Promise<boolean> {
    const result = await pool.query(
      "DELETE FROM feature_flags WHERE \"key\" = $1 AND environment = $2",
      [key, environment],
    );
    return result.rowCount === 1;
  }

  return { create, list, find, update, remove };
}
