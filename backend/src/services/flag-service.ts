import { createHmac } from "node:crypto";

import type {
  CreateFeatureFlag,
  FeatureFlag,
  UpdateFeatureFlag,
} from "../models/feature-flag.js";
import type { createFlagRepository } from "../repositories/flag-repository.js";
import { createHttpError } from "../utils/http-error.js";

export function createFlagService(
  flags: ReturnType<typeof createFlagRepository>,
  rolloutSecret: string,
) {
  const notFound = () =>
    createHttpError(404, "FLAG_NOT_FOUND", "Feature flag was not found.");

  async function create(input: CreateFeatureFlag): Promise<FeatureFlag> {
    try {
      return await flags.create(input);
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "23505"
      ) {
        throw createHttpError(
          409,
          "FLAG_ALREADY_EXISTS",
          "A flag with this key and environment already exists.",
        );
      }
      throw error;
    }
  }

  function list(environment?: string): Promise<FeatureFlag[]> {
    return flags.list(environment);
  }

  async function get(key: string, environment: string): Promise<FeatureFlag> {
    const flag = await flags.find(key, environment);
    if (flag === null) throw notFound();
    return flag;
  }

  async function update(
    key: string,
    environment: string,
    input: UpdateFeatureFlag,
  ): Promise<FeatureFlag> {
    const flag = await flags.update(key, environment, input);
    if (flag === null) throw notFound();
    return flag;
  }

  async function remove(key: string, environment: string): Promise<void> {
    if (!(await flags.remove(key, environment))) throw notFound();
  }

  async function evaluate(
    key: string,
    environment: string,
    subject: string,
  ): Promise<boolean> {
    const flag = await get(key, environment);
    if (!flag.enabled) return false;

    const digest = createHmac("sha256", rolloutSecret)
      .update(`${key}\0${environment}\0${subject}`)
      .digest();
    const bucket = Math.floor((digest.readUInt32BE(0) / 2 ** 32) * 100);
    return bucket < flag.rolloutPercentage;
  }

  return { create, list, get, update, remove, evaluate };
}
