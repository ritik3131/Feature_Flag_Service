export type HttpError = Error & {
  code: string;
  status: number;
};

export function createHttpError(status: number, code: string, message: string): HttpError {
  return Object.assign(new Error(message), { status, code });
}

export function isHttpError(error: unknown): error is HttpError {
  return error instanceof Error
    && "status" in error
    && "code" in error
    && typeof error.status === "number"
    && typeof error.code === "string";
}
