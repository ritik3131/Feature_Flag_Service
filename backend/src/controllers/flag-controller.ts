import type { RequestHandler } from "express";

import type { createFlagService } from "../services/flag-service.js";
import { sendError, toFlagResponse } from "../utils/responses.js";
import {
  createFlagSchema,
  environmentSchema,
  keySchema,
  subjectSchema,
  updateFlagSchema,
} from "../validators/flag-validator.js";

export function createFlagController(
  flags: ReturnType<typeof createFlagService>,
) {
  const validation = (
    response: Parameters<RequestHandler>[1],
    requestId: string,
  ): void => {
    sendError(
      response,
      requestId,
      400,
      "VALIDATION_ERROR",
      "Request validation failed.",
    );
  };

  const identity = (
    keyValue: unknown,
    environmentValue: unknown,
  ): { key: string; environment: string } | null => {
    const key = keySchema.safeParse(keyValue);
    const environment = environmentSchema.safeParse(environmentValue);
    return key.success && environment.success
      ? { key: key.data, environment: environment.data }
      : null;
  };

  const create: RequestHandler = async (request, response) => {
    const input = createFlagSchema.safeParse(request.body);
    if (!input.success) return validation(response, request.requestId);
    const flag = await flags.create({
      key: input.data.key,
      environment: input.data.environment,
      enabled: input.data.enabled,
      rolloutPercentage: input.data.rollout_percentage,
    });
    response
      .location(`/flags/${flag.key}?env=${flag.environment}`)
      .status(201)
      .json(toFlagResponse(flag));
  };

  const list: RequestHandler = async (request, response) => {
    const env = request.query.env;
    if (env !== undefined && !environmentSchema.safeParse(env).success)
      return validation(response, request.requestId);
    const result = await flags.list(env as string | undefined);
    response.json(result.map(toFlagResponse));
  };

  const get: RequestHandler = async (request, response) => {
    const flagIdentity = identity(request.params.key, request.query.env);
    if (flagIdentity === null) return validation(response, request.requestId);
    response.json(
      toFlagResponse(
        await flags.get(flagIdentity.key, flagIdentity.environment),
      ),
    );
  };

  const update: RequestHandler = async (request, response) => {
    const flagIdentity = identity(request.params.key, request.query.env);
    const input = updateFlagSchema.safeParse(request.body);
    if (flagIdentity === null || !input.success)
      return validation(response, request.requestId);
    const flag = await flags.update(
      flagIdentity.key,
      flagIdentity.environment,
      {
        enabled: input.data.enabled,
        rolloutPercentage: input.data.rollout_percentage,
      },
    );
    response.json(toFlagResponse(flag));
  };

  const remove: RequestHandler = async (request, response) => {
    const flagIdentity = identity(request.params.key, request.query.env);
    if (flagIdentity === null) return validation(response, request.requestId);
    await flags.remove(flagIdentity.key, flagIdentity.environment);
    response.status(204).send();
  };

  const evaluate: RequestHandler = async (request, response) => {
    const flagIdentity = identity(request.params.key, request.query.env);
    const subject = subjectSchema.safeParse(
      request.header("X-Evaluation-Subject"),
    );
    if (flagIdentity === null || !subject.success)
      return validation(response, request.requestId);
    const enabled = await flags.evaluate(
      flagIdentity.key,
      flagIdentity.environment,
      subject.data,
    );
    response.json({
      key: flagIdentity.key,
      environment: flagIdentity.environment,
      enabled,
    });
  };

  return { create, list, get, update, remove, evaluate };
}
