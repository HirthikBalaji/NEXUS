import type { MiddlewareHandler } from 'hono';
import type { AppEnv } from '../env.js';
import { createAuth } from '../auth/auth.js';
import { createDb, type NexusDb } from '../db/index.js';
import { jsonError } from '../utils/errors.js';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  image?: string | null;
}

export interface AuthVariables {
  user: AuthUser;
  sessionId: string;
  db: NexusDb;
}

export const requireAuth: MiddlewareHandler<{
  Bindings: AppEnv;
  Variables: AuthVariables;
}> = async (c, next) => {
  const auth = createAuth(c.env, c.req.raw);
  const result = await auth.api.getSession({
    headers: c.req.raw.headers,
  });

  if (!result || !result.user || !result.session) {
    return jsonError(c, 401, 'UNAUTHORIZED', 'Authentication required');
  }

  c.set('user', {
    id: result.user.id,
    name: result.user.name,
    email: result.user.email,
    image: result.user.image ?? null,
  });
  c.set('sessionId', result.session.id);
  c.set('db', createDb(c.env.DB));
  return next();
};
