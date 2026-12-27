import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import type { AppEnv } from '../env.js';
import { createDb, fullSchema } from '../db/index.js';
import { hashPassword, verifyPassword } from './password.js';
import { provisionPersonalWorkspace } from '../services/workspaceService.js';

export function createAuth(env: AppEnv, request?: Request) {
  const db = createDb(env.DB);
  const requestOrigin = request ? new URL(request.url).origin : undefined;
  const baseURL = requestOrigin || env.BETTER_AUTH_URL || 'http://localhost:8787';

  const trusted = Array.from(
    new Set(
      [
        requestOrigin,
        env.APP_ORIGIN,
        env.BETTER_AUTH_URL,
        'http://localhost:5173',
        'http://127.0.0.1:5173',
        'http://localhost:8787',
        'http://127.0.0.1:8787',
      ].filter((v): v is string => Boolean(v))
    )
  );

  return betterAuth({
    appName: 'NEXUS',
    secret: env.BETTER_AUTH_SECRET,
    baseURL,
    trustedOrigins: trusted,
    database: drizzleAdapter(db, {
      provider: 'sqlite',
      schema: fullSchema,
      transaction: false,
    }),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      password: {
        hash: hashPassword,
        verify: verifyPassword,
      },
    },
    rateLimit: {
      enabled: true,
      window: 60,
      max: 60,
      storage: 'memory',
    },
    advanced: {
      database: {
        generateId: 'uuid',
        validateSchema: false,
      },
    },
    databaseHooks: {
      user: {
        create: {
          after: async (createdUser) => {
            await provisionPersonalWorkspace(db, createdUser.id);
          },
        },
      },
    },
  });
}

export type NexusAuth = ReturnType<typeof createAuth>;
