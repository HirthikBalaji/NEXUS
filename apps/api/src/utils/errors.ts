import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { ApiErrorEnvelope } from '@nexus/shared';

export class AppError extends Error {
  constructor(
    public readonly status: ContentfulStatusCode,
    public readonly code: ApiErrorEnvelope['error']['code'],
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function jsonError(
  c: Context,
  status: ContentfulStatusCode,
  code: ApiErrorEnvelope['error']['code'],
  message: string,
  details?: unknown
) {
  const payload: ApiErrorEnvelope = {
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
    },
  };
  return c.json(payload, status);
}
